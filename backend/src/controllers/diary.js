import { z } from "zod";
import prisma from "../lib/prisma.js";
import { env } from "../config/env.js";
import { asyncHandler, HttpError, parseOrThrow, uuidSchema } from "../lib/http.js";
import { mutation } from "./workouts.controller.js";

const macros = ["calories", "proteinGrams", "carbohydratesGrams", "fatGrams"];
const DAY = 86400000;

// A missing value stays null. It must never reach the app as zero.
const values = (row) => Object.fromEntries(macros.map((k) => [k, row[k] === null ? null : Number(row[k])]));
const meal = (row) => ({
  id: row.id,
  source: row.source,
  name: row.description,
  kind: row.kind,
  portion: row.portion,
  consumedAt: row.consumedAt,
  edited: !!row.editedAt,
  ...values(row),
});
const favorite = ({ id, name, kind, portion, ...row }) => ({ id, name, kind, portion, ...values(row) });

const range = z
  .object({ from: z.string().datetime(), to: z.string().datetime() })
  .strict()
  .refine(({ from, to }) => {
    const span = Date.parse(to) - Date.parse(from);
    return span > 0 && span <= 100 * DAY;
  });

/** GET /api/v1/nutrition/diary?from=<instant>&to=<instant>. The app decides where its local days begin. */
export const readDiary = asyncHandler(async (req, res) => {
  const { from, to } = parseOrThrow(range, req.query, "Período inválido.");
  const { userId } = req.auth;
  const [meals, favorites] = await Promise.all([
    prisma.meal.findMany({
      where: { userId, consumedAt: { gte: new Date(from), lt: new Date(to) } },
      orderBy: [{ consumedAt: "desc" }, { id: "desc" }],
    }),
    prisma.favoriteMeal.findMany({ where: { userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] }),
  ]);
  res.json({
    meals: meals.map(meal),
    favorites: favorites.map(favorite),
    // Lets the app hide the estimate when this server has no AI.
    analysis: env.NUTRITION_AI_MODE === "mock" || !!env.GEMINI_API_KEY,
  });
});

const amount = (max) => z.number().min(0).max(max).multipleOf(0.01).nullable();
const content = {
  name: z.string().trim().min(1).max(5000),
  kind: z.enum(["breakfast", "lunch", "dinner", "snack"]).nullable(),
  portion: z.string().trim().min(1).max(100).nullable(),
  calories: amount(20000),
  proteinGrams: amount(5000),
  carbohydratesGrams: amount(5000),
  fatGrams: amount(5000),
};
const keys = { id: uuidSchema, owner: uuidSchema };
// The app refuses future meals. One day of tolerance keeps a fast device clock from blocking the queue.
const consumedAt = z
  .string()
  .datetime()
  .refine((x) => Date.parse(x) <= Date.now() + DAY);
const change = z.discriminatedUnion("action", [
  z.object({ ...keys, action: z.literal("add"), consumedAt, ...content }).strict(),
  z.object({ ...keys, action: z.literal("edit"), at: z.string().datetime(), consumedAt, ...content }).strict(),
  z.object({ ...keys, action: z.literal("remove") }).strict(),
  z.object({ ...keys, action: z.literal("favorite"), ...content }).strict(),
  z.object({ ...keys, action: z.literal("unfavorite") }).strict(),
]);

/** PUT /api/v1/nutrition/diary, one change from the device queue. */
export const changeDiary = mutation(
  200,
  async (tx, userId, req) => {
    const op = parseOrThrow(change, req.body);
    if (!req.get("Idempotency-Key")) throw new HttpError(400, "Operação sem chave.");
    if (op.owner !== userId) throw new HttpError(403, "Conta divergente.");
    const { action, id, owner, at, name, ...data } = op;
    const mine = { id, userId };
    if (action === "add")
      await tx.meal.create({ data: { ...data, ...mine, source: "MANUAL", description: name } });
    else if (action === "edit") {
      // The device may have been offline. The latest correction made by the person prevails, and a
      // correction never brings back a meal deleted on another device.
      const editedAt = new Date(Math.min(Date.parse(at), Date.now()));
      await tx.meal.updateMany({
        where: { ...mine, OR: [{ editedAt: null }, { editedAt: { lte: editedAt } }] },
        data: { ...data, description: name, editedAt },
      });
    } else if (action === "remove") await tx.meal.deleteMany({ where: mine });
    else if (action === "favorite") await tx.favoriteMeal.create({ data: { ...data, ...mine, name } });
    else await tx.favoriteMeal.deleteMany({ where: mine });
    return { id, action };
  },
  true,
);
