import { z } from "zod";
import prisma from "../lib/prisma.js";
import { HttpError, parseOrThrow, uuidSchema } from "../lib/http.js";
import { mutation } from "./workouts.controller.js";
import { requireConsent } from "./consents.js";
import { page } from "./progress.js";

const questions = ["energy", "fatigue", "stress", "recovery"];

/** GET /api/v1/progress/check-ins, latest first. A question without an answer stays null. */
export const checkIns = page(
  "day",
  (args) => prisma.checkIn.findMany(args),
  ({ id, day, energy, fatigue, stress, recovery }) => ({
    id, day: day.toISOString().slice(0, 10), energy, fatigue, stress, recovery,
  }),
  200,
);

const answer = z.object({ value: z.number().int().min(1).max(5).nullable(), at: z.string().datetime() }).strict();
const common = {
  id: uuidSchema,
  owner: uuidSchema,
  // Only part of the receipt's digest, never stored. Without it, few possible answers could be guessed.
  salt: uuidSchema,
  // The person's local day. The tolerance covers other time zones and a fast device clock.
  day: z.string().date().refine((x) => Date.parse(x) <= Date.now() + 2 * 86400000),
};
const answers = z
  .object(Object.fromEntries(questions.map((k) => [k, answer.optional()])))
  .strict()
  .refine((x) => Object.keys(x).length > 0);
const change = z.discriminatedUnion("action", [
  z.object({ ...common, action: z.literal("add"), answers }).strict(),
  z.object({ ...common, action: z.literal("edit"), answers }).strict(),
  z.object({ ...common, action: z.literal("remove"), at: z.string().datetime() }).strict(),
]);

/** PUT /api/v1/progress/check-ins, one change from the device queue. */
export const changeCheckIn = mutation(
  200,
  async (tx, userId, req) => {
    const op = parseOrThrow(change, req.body);
    if (!req.get("Idempotency-Key")) throw new HttpError(400, "Operação sem chave.");
    if (op.owner !== userId) throw new HttpError(403, "Conta divergente.");
    const { id, action } = op,
      day = new Date(op.day);
    if (action !== "remove") await requireConsent(tx, userId, "check_in", true);
    const given =
      action === "remove" ? Object.fromEntries(questions.map((k) => [k, { value: null, at: op.at }])) : op.answers;
    // One check-in a day. Answers from two devices are joined, and the latest prevails in each question.
    const row = await tx.checkIn.findUnique({ where: { userId_day: { userId, day } } });
    const data = {};
    for (const [key, { value, at }] of Object.entries(given)) {
      const when = new Date(Math.min(Date.parse(at), Date.now()));
      if (row?.[key + "At"] > when) continue;
      data[key] = value;
      data[key + "At"] = when;
    }
    const next = { ...row, ...data };
    if (questions.every((k) => next[k] == null)) {
      if (row) await tx.checkIn.delete({ where: { id: row.id } });
    } else if (row) await tx.checkIn.update({ where: { id: row.id }, data });
    else await tx.checkIn.create({ data: { ...data, id, userId, day } });
    return { id, action };
  },
  true,
);
