import { Prisma } from "@prisma/client";
import { z } from "zod";
import prisma from "../lib/prisma.js";
import { asyncHandler, HttpError, parseOrThrow, uuidSchema } from "../lib/http.js";
import { mutation } from "./workouts.controller.js";

const DAY = 86400000;
// The app stops at 15 a day. The margin lets two devices that were offline send everything.
const MOST = 1000;
// A plan is not a history. What was eaten is in the diary, so old weeks are erased.
const KEPT = 60;
const empty = { day: null, meal: null, name: null, recipeId: null, portions: null, cook: null, dish: Prisma.DbNull };
const oldest = () => new Date(Date.now() - KEPT * DAY).toISOString().slice(0, 10);
const number = (x) => (x === null ? null : Number(x));

/** GET /api/v1/nutrition/menu. What the person intends to eat, from 60 days ago on. */
export const readMenu = asyncHandler(async (req, res) => {
  const rows = await prisma.menuItem.findMany({
    where: { userId: req.auth.userId, state: { not: "removed" }, day: { gte: oldest() } },
    orderBy: [{ day: "asc" }, { id: "asc" }],
  });
  res.json({
    items: rows.map(({ userId, decidedAt, ...x }) => ({
      ...x,
      at: decidedAt,
      portions: number(x.portions),
      cook: number(x.cook),
    })),
  });
});

const keys = {
  id: uuidSchema,
  owner: uuidSchema,
  at: z.string().datetime(),
  // Only part of the receipt's digest, never stored. Without it, common names could be guessed.
  salt: uuidSchema,
};
const value = (max) => z.number().min(0).max(max).multipleOf(0.01).nullable();
const change = z.discriminatedUnion("action", [
  z
    .object({
      ...keys,
      action: z.literal("put"),
      state: z.enum(["planned", "eaten"]),
      day: z.string().date(),
      meal: z.enum(["breakfast", "lunch", "snack", "dinner"]),
      name: z.string().trim().min(1).max(2000),
      recipeId: uuidSchema.nullable(),
      // What the person intends to eat, and how much to buy for and prepare. Zero is for leftovers.
      portions: z.number().positive().max(50).multipleOf(0.01).nullable(),
      cook: z.number().min(0).max(50).multipleOf(0.01).nullable(),
      // Values of a favorite meal when it was planned.
      dish: z
        .object({
          portion: z.string().trim().min(1).max(100).nullable(),
          calories: value(20000),
          proteinGrams: value(5000),
          carbohydratesGrams: value(5000),
          fatGrams: value(5000),
        })
        .strict()
        .nullable(),
    })
    .strict(),
  z.object({ ...keys, action: z.literal("remove") }).strict(),
]);

/** PUT /api/v1/nutrition/menu, the current state of one planned meal. The latest decision of the person prevails. */
export const changeMenu = mutation(
  200,
  async (tx, userId, req) => {
    const { action, id, owner, at, salt, ...data } = parseOrThrow(change, req.body);
    if (!req.get("Idempotency-Key")) throw new HttpError(400, "Operação sem chave.");
    if (owner !== userId) throw new HttpError(403, "Conta divergente.");
    const put = action === "put",
      recipe = put && data.recipeId !== null;
    if (put && ((data.portions !== null) !== recipe || (data.cook !== null) !== recipe || (recipe && data.dish)))
      throw new HttpError(400, "Refeição planejada incompatível.");
    const where = { userId_id: { userId, id } };
    const row = await tx.menuItem.findUnique({ where });
    // A device with a fast clock must not win over later changes.
    const decidedAt = new Date(Math.min(Date.parse(at), Date.now()));
    if (row && row.decidedAt > decidedAt) return { id, action };
    if (put && row?.state !== "planned" && row?.state !== "eaten") {
      const count = await tx.menuItem.count({ where: { userId, state: { not: "removed" } } });
      if (count >= MOST) throw new HttpError(409, "A semana da sua conta está cheia. Exclua itens para guardar outros.");
    }
    // A removed meal keeps only its number and the date, so an older change that arrives late does not bring it back.
    const next = put ? { ...data, dish: data.dish ?? Prisma.DbNull } : { ...empty, state: "removed" };
    await tx.menuItem.upsert({
      where,
      update: { ...next, decidedAt },
      create: { ...where.userId_id, ...next, decidedAt },
    });
    await tx.menuItem.deleteMany({
      where: {
        userId,
        OR: [
          { day: { lt: oldest() } },
          // Long enough for a device left offline.
          { state: "removed", decidedAt: { lt: new Date(Date.now() - 180 * DAY) }, NOT: { id } },
        ],
      },
    });
    return { id, action };
  },
  true,
);
