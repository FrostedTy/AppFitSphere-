import { z } from "zod";
import prisma from "../lib/prisma.js";
import { asyncHandler, HttpError, parseOrThrow, uuidSchema } from "../lib/http.js";
import { mutation } from "./workouts.controller.js";

// The app stops at 100. The margin lets two devices that were offline send everything, copies included.
const MOST = 250;
const fields = ["name", "servings", "minutes", "method", "readyGrams", "ingredients"];

/** GET /api/v1/nutrition/recipes. Only the recipes the person wrote. */
export const readRecipes = asyncHandler(async (req, res) => {
  const rows = await prisma.recipe.findMany({ where: { userId: req.auth.userId }, orderBy: { id: "asc" } });
  res.json({
    items: rows.map((row) => ({
      id: row.id,
      rev: row.rev,
      ...Object.fromEntries(fields.map((k) => [k, row[k]])),
      readyGrams: row.readyGrams === null ? null : Number(row.readyGrams),
    })),
  });
});

const grams = z.number().positive().max(100000).multipleOf(0.01).nullable();
const ingredient = z
  .object({
    name: z.string().trim().min(1).max(60),
    amount: grams,
    unit: z.enum(["g", "ml", "un", "tbsp", "dessert", "tsp", "cup", "glass", "clove", "slice", "pinch"]).nullable(),
    // Weight of the whole amount, when it was not given in grams.
    grams,
    foodId: z.number().int().min(1).max(9999).nullable(),
    // What the person decided: it counts in the values, it does not, or it is frying fat with an unknown amount left.
    count: z.enum(["yes", "no", "fry"]),
  })
  .strict()
  .refine((x) => (x.amount === null) === (x.unit === null), "Quantidade sem unidade.")
  .refine((x) => x.unit !== "g" || x.grams === null, "Peso repetido.");
const keys = {
  id: uuidSchema,
  owner: uuidSchema,
  // Versions this device already knew. Any other one on the server was written somewhere else.
  from: z.array(uuidSchema).max(50),
};
const change = z.discriminatedUnion("action", [
  z
    .object({
      ...keys,
      action: z.literal("put"),
      rev: uuidSchema,
      name: z.string().trim().min(1).max(80),
      servings: z.number().int().min(1).max(50),
      minutes: z.number().int().min(1).max(1440).nullable(),
      method: z.string().trim().min(1).max(4000).nullable(),
      readyGrams: grams,
      ingredients: z.array(ingredient).min(1).max(30),
    })
    .strict(),
  z.object({ ...keys, action: z.literal("remove") }).strict(),
]);

/** PUT /api/v1/nutrition/recipes. A version written elsewhere is never replaced: the app keeps both. */
export const changeRecipe = mutation(
  200,
  async (tx, userId, req) => {
    const { action, id, owner, from, ...data } = parseOrThrow(change, req.body);
    if (!req.get("Idempotency-Key")) throw new HttpError(400, "Operação sem chave.");
    if (owner !== userId) throw new HttpError(403, "Conta divergente.");
    const where = { userId_id: { userId, id } };
    const row = await tx.recipe.findUnique({ where, select: { rev: true } });
    if (row && row.rev !== data.rev && !from.includes(row.rev)) return { id, action, conflict: true };
    if (action === "remove") {
      await tx.recipe.deleteMany({ where: { userId, id } });
      return { id, action };
    }
    if (!row && (await tx.recipe.count({ where: { userId } })) >= MOST)
      throw new HttpError(409, "Sua conta já tem receitas demais. Exclua uma para guardar outra.");
    await tx.recipe.upsert({ where, update: data, create: { ...where.userId_id, ...data } });
    return { id, action };
  },
  true,
);
