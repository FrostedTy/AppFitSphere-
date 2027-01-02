import { z } from "zod";
import prisma from "../lib/prisma.js";
import { env } from "../config/env.js";
import { consentTexts } from "../consents/texts.js";
import { asyncHandler, HttpError, parseOrThrow, uuidSchema } from "../lib/http.js";
import { intents, limits, review, RULE, shift } from "../nutrition/adjust.js";
import { latest } from "./consents.js";
import { mutation } from "./workouts.controller.js";

const purpose = "calories",
  version = Math.max(...Object.keys(consentTexts[purpose]));
/** Without the lowest goal decided by a dietitian, the switch alone does not turn it on. */
const enabled = () => env.CALORIE_SUGGESTIONS && limits.lowGoal !== null;
const conflict = (message) => {
  throw new HttpError(409, message);
};
const active = async (db, userId) => {
  const row = await latest(db, userId, purpose);
  return !!row && !row.revokedAt && row.version >= version;
};
// An explicit withdrawal of the measurements also covers this use of them.
const withdrawn = async (db, userId) => !!(await latest(db, userId, "body"))?.revokedAt;

/** Whether the app shows the feature. Off, it stays visible only to withdraw or erase. */
export async function adjustmentVisible(userId) {
  if (enabled()) return true;
  const [allowed, saved] = await Promise.all([
    active(prisma, userId),
    prisma.calorieAdjustment.findFirst({ where: { userId }, select: { id: true } }),
  ]);
  return allowed || !!saved;
}

// Minutes as in getTimezoneOffset(). The server clock decides which day it is.
const offset = z.coerce.number().int().min(-840).max(720);
const intent = z.enum(Object.keys(intents));

async function analyse(db, userId, { intent, offset }) {
  const local = (at) => new Date(+at - offset * 60000).toISOString().slice(0, 10);
  const today = local(new Date()),
    first = shift(today, -14),
    from = new Date(Date.parse(first) + offset * 60000);
  const [user, marks, meals, weights] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { calorieGoal: true, goalsSetAt: true } }),
    db.completeDay.findMany({
      where: { userId, complete: true, day: { gte: new Date(first), lte: new Date(today) } },
      select: { day: true },
    }),
    db.meal.findMany({ where: { userId, consumedAt: { gte: from } }, select: { consumedAt: true, calories: true } }),
    db.bodyWeightEntry.findMany({
      where: { userId, measuredAt: { gte: from }, weightKg: { not: null } },
      select: { measuredAt: true, weightKg: true },
    }),
  ]);
  const sums = new Map();
  for (const { consumedAt, calories } of meals) {
    const day = local(consumedAt),
      sum = sums.has(day) ? sums.get(day) : 0;
    sums.set(day, sum === null || calories === null ? null : sum + Number(calories));
  }
  // A marked day left without meals does not count.
  const days = marks.map((x) => x.day.toISOString().slice(0, 10)).filter((day) => sums.has(day));
  return {
    goal: user.calorieGoal,
    ...review({
      intent,
      today,
      todayDone: days.includes(today),
      goal: user.calorieGoal,
      goalDay: user.goalsSetAt && local(user.goalsSetAt),
      days: days.map((day) => ({ day, calories: sums.get(day) })),
      weights: weights.map((x) => ({ day: local(x.measuredAt), kg: Number(x.weightKg) })),
    }),
  };
}

const lastSaved = (db, userId) =>
  db.calorieAdjustment.findFirst({ where: { userId, undoneAt: null }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });

/** GET /api/v1/nutrition/adjustment?offset=180&intent=maintain. Without an intent it reads neither weight nor meals. */
export const readAdjustment = asyncHandler(async (req, res) => {
  const query = parseOrThrow(z.object({ offset, intent: intent.optional() }).strict(), req.query);
  const { userId } = req.auth;
  const [consented, history, last, user] = await Promise.all([
    active(prisma, userId),
    prisma.calorieAdjustment.findMany({
      where: { userId },
      omit: { userId: true },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 10,
    }),
    lastSaved(prisma, userId),
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { calorieGoal: true } }),
  ]);
  const blocked = enabled() && consented && (await withdrawn(prisma, userId));
  const status = !enabled() ? "unavailable" : !consented ? "consent" : blocked ? "body" : "ready";
  res.json({
    status,
    consented,
    history,
    // Only while the goal is still the one that was saved here.
    undo: last && last.after === user.calorieGoal ? last.id : null,
    review: status === "ready" && query.intent ? await analyse(prisma, userId, query) : null,
  });
});

// The salt is only part of the receipt's digest and is never stored.
const keys = { id: uuidSchema, owner: uuidSchema, salt: uuidSchema };
const change = z.discriminatedUnion("action", [
  z
    .object({
      ...keys,
      action: z.literal("accept"),
      intent,
      offset,
      before: z.number().int().positive(),
      suggested: z.number().int().positive(),
      calories: z.number().int().positive().max(20000),
    })
    .strict()
    .refine((x) => x.calories > x.before && x.calories <= x.before + limits.maxStep),
  z.object({ ...keys, action: z.literal("undo") }).strict(),
]);

/** PUT /api/v1/nutrition/adjustment. Nothing changes the goal without this confirmation. */
export const changeAdjustment = mutation(
  200,
  async (tx, userId, req) => {
    const op = parseOrThrow(change, req.body);
    if (!req.get("Idempotency-Key")) throw new HttpError(400, "Operação sem chave.");
    if (op.owner !== userId) throw new HttpError(403, "Conta divergente.");
    const { id, action } = op;
    const setGoal = (calorieGoal) =>
      tx.user.update({ where: { id: userId }, data: { calorieGoal, goalsSetAt: new Date() } });
    if (action === "undo") {
      const row = await lastSaved(tx, userId);
      const { calorieGoal } = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { calorieGoal: true } });
      if (row?.id !== id || row.after !== calorieGoal) conflict("Sua meta já mudou. Confira os valores atuais.");
      await tx.calorieAdjustment.update({ where: { id }, data: { undoneAt: new Date() } });
      await setGoal(row.before);
      return { id, action };
    }
    if (!enabled()) conflict("O ajuste de calorias está desligado.");
    if (!(await active(tx, userId)))
      throw new HttpError(403, "Esta ação precisa da sua autorização.", { code: "CONSENT_REQUIRED" });
    if (await withdrawn(tx, userId)) conflict("Autorize as medidas corporais antes de continuar.");
    // Calculated again here: what the screen showed may be old.
    const now = await analyse(tx, userId, op);
    if (now.kind !== "up" || now.goal !== op.before || now.suggested !== op.suggested)
      conflict("Seus dados mudaram. Confira a sugestão de novo.");
    await tx.calorieAdjustment.create({
      data: {
        id, userId, intent: op.intent, rule: RULE, before: op.before, suggested: op.suggested, after: op.calories,
      },
    });
    await setGoal(op.calories);
    return { id, action };
  },
  true,
);
