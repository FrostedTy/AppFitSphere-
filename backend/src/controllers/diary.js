import { z } from "zod";
import prisma from "../lib/prisma.js";
import { env } from "../config/env.js";
import { asyncHandler, HttpError, parseOrThrow, uuidSchema } from "../lib/http.js";
import { limits } from "../nutrition/adjust.js";
import { adjustmentVisible } from "./adjustment.js";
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
// Goals typed by the person, stored on the account. Empty means "no goal", and nothing is suggested.
const goalColumns = {
  calories: "calorieGoal",
  proteinGrams: "proteinGoalG",
  carbohydratesGrams: "carbohydrateGoalG",
  fatGrams: "fatGoalG",
  water: "waterGoalMl",
};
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
  const where = { userId, consumedAt: { gte: new Date(from), lt: new Date(to) } };
  const [meals, favorites, water, completeDays, user, adjust] = await Promise.all([
    prisma.meal.findMany({
      where,
      orderBy: [{ consumedAt: "desc" }, { id: "desc" }],
    }),
    prisma.favoriteMeal.findMany({ where: { userId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] }),
    prisma.waterEntry.findMany({
      where,
      orderBy: [{ consumedAt: "desc" }, { id: "desc" }],
      select: { id: true, ml: true, consumedAt: true },
    }),
    prisma.completeDay.findMany({
      // One day of margin on each side, because these are local days. The app keeps only the ones it asked for.
      where: { userId, complete: true, day: { gte: new Date(Date.parse(from) - DAY), lte: new Date(Date.parse(to) + DAY) } },
      orderBy: { day: "asc" },
      select: { day: true },
    }),
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { goalsSetAt: true, avoidFoods: true, ...Object.fromEntries(Object.values(goalColumns).map((k) => [k, true])) },
    }),
    adjustmentVisible(userId),
  ]);
  res.json({
    meals: meals.map(meal),
    favorites: favorites.map(favorite),
    water,
    goals: Object.fromEntries(Object.entries(goalColumns).map(([k, column]) => [k, Number(user[column]) || null])),
    goalsAt: user.goalsSetAt,
    avoid: user.avoidFoods,
    completeDays: completeDays.map((x) => x.day.toISOString().slice(0, 10)),
    // Lets the app hide the estimate when this server has no AI.
    analysis: env.NUTRITION_AI_MODE === "mock" || !!env.GEMINI_API_KEY,
    // The same for the barcode lookup.
    barcode: !!env.FOOD_DATA_CONTACT,
    // And for the calorie adjustment.
    adjust,
    // Goals below this get a notice in the app. Empty means no notice.
    lowGoal: limits.lowGoal,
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
// Values typed by the person, from the food table of the app, from a package or from both. TEXT and IMAGE are AI
// estimates, which reach the diary only after the person reviews and saves them.
const source = z.enum(["MANUAL", "TACO", "OPEN_FOOD_FACTS", "MIXED", "TEXT", "IMAGE"]).optional();
const keys = { id: uuidSchema, owner: uuidSchema };
// The app refuses future meals. One day of tolerance keeps a fast device clock from blocking the queue.
const consumedAt = z
  .string()
  .datetime()
  .refine((x) => Date.parse(x) <= Date.now() + DAY);
const goal = (max, step) => z.number().positive().max(max).multipleOf(step).nullable();
const change = z.discriminatedUnion("action", [
  z
    .object({
      ...keys,
      action: z.literal("add"),
      consumedAt,
      source,
      // When the person changed the estimate before saving it.
      at: z.string().datetime().optional(),
      ...content,
    })
    .strict(),
  z
    .object({ ...keys, action: z.literal("edit"), at: z.string().datetime(), consumedAt, source, ...content })
    .strict(),
  z.object({ ...keys, action: z.literal("remove") }).strict(),
  z.object({ ...keys, action: z.literal("favorite"), ...content }).strict(),
  z.object({ ...keys, action: z.literal("unfavorite") }).strict(),
  z.object({ ...keys, action: z.literal("drink"), consumedAt, ml: z.number().int().min(1).max(10000) }).strict(),
  z.object({ ...keys, action: z.literal("undrink") }).strict(),
  z
    .object({
      ...keys,
      action: z.literal("day"),
      // The person's local day. The tolerance covers other time zones and a fast device clock.
      day: z.string().date().refine((x) => Date.parse(x) <= Date.now() + 2 * DAY),
      complete: z.boolean(),
      at: z.string().datetime(),
    })
    .strict(),
  z
    .object({
      ...keys,
      action: z.literal("avoid"),
      // Only part of the receipt's digest, never stored. Without it, common words could be guessed.
      salt: uuidSchema,
      at: z.string().datetime(),
      words: z.array(z.string().trim().min(1).max(40)).max(30),
    })
    .strict(),
  z
    .object({
      ...keys,
      action: z.literal("goals"),
      at: z.string().datetime(),
      calories: goal(20000, 1),
      proteinGrams: goal(5000, 0.01),
      carbohydratesGrams: goal(5000, 0.01),
      fatGrams: goal(5000, 0.01),
      water: goal(20000, 1),
    })
    .strict(),
]);

// A device with a fast clock must not win over later changes.
const notLater = (at) => new Date(Math.min(Date.parse(at), Date.now()));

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
      await tx.meal.create({
        data: { source: "MANUAL", ...data, ...mine, description: name, editedAt: at && notLater(at) },
      });
    else if (action === "edit") {
      // The device may have been offline. The latest correction made by the person prevails, and a
      // correction never brings back a meal deleted on another device.
      const editedAt = notLater(at);
      await tx.meal.updateMany({
        where: { ...mine, OR: [{ editedAt: null }, { editedAt: { lte: editedAt } }] },
        data: { ...data, description: name, editedAt },
      });
    } else if (action === "remove") await tx.meal.deleteMany({ where: mine });
    else if (action === "favorite") await tx.favoriteMeal.create({ data: { ...data, ...mine, name } });
    else if (action === "unfavorite") await tx.favoriteMeal.deleteMany({ where: mine });
    else if (action === "drink") await tx.waterEntry.create({ data: { ...data, ...mine } });
    else if (action === "undrink") await tx.waterEntry.deleteMany({ where: mine });
    else if (action === "day") {
      const where = { userId_day: { userId, day: new Date(data.day) } },
        next = { complete: data.complete, decidedAt: notLater(at) };
      const row = await tx.completeDay.findUnique({ where });
      // The latest decision prevails, as with the goals.
      if (!row || row.decidedAt <= next.decidedAt)
        await tx.completeDay.upsert({ where, update: next, create: { ...where.userId_day, ...next } });
    } else if (action === "avoid") {
      const avoidSetAt = notLater(at);
      await tx.user.updateMany({
        where: { id: userId, OR: [{ avoidSetAt: null }, { avoidSetAt: { lte: avoidSetAt } }] },
        data: { avoidSetAt, avoidFoods: data.words },
      });
    } else {
      // As with corrections, the latest decision prevails when two devices changed the goals.
      const goalsSetAt = notLater(at);
      await tx.user.updateMany({
        where: { id: userId, OR: [{ goalsSetAt: null }, { goalsSetAt: { lte: goalsSetAt } }] },
        data: { goalsSetAt, ...Object.fromEntries(Object.entries(goalColumns).map(([k, column]) => [column, data[k]])) },
      });
    }
    return { id, action };
  },
  true,
);
