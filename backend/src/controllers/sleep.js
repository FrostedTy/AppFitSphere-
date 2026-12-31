import { z } from "zod";
import prisma from "../lib/prisma.js";
import { HttpError, parseOrThrow, uuidSchema } from "../lib/http.js";
import { mutation } from "./workouts.controller.js";
import { requireConsent } from "./consents.js";
import { page } from "./progress.js";

const DAY = 86400000;

/** GET /api/v1/progress/sleep, latest first. */
export const sleep = page(
  "wokeAt",
  (args) => prisma.sleepEntry.findMany(args),
  ({ id, sleptAt, wokeAt, sleptOffset, wokeOffset, awakeMinutes, quality, source }) => ({
    id, sleptAt, wokeAt, sleptOffset, wokeOffset, awakeMinutes, quality, source,
  }),
  200,
);

const keys = { id: uuidSchema, owner: uuidSchema };
const offset = z.number().int().min(-840).max(840);
const content = {
  // Only part of the receipt's digest, never stored. Without it, few possible answers could be guessed.
  salt: uuidSchema,
  sleptAt: z.string().datetime(),
  // One day of tolerance keeps a fast device clock from blocking the queue.
  wokeAt: z.string().datetime().refine((x) => Date.parse(x) <= Date.now() + DAY),
  sleptOffset: offset,
  wokeOffset: offset,
  awakeMinutes: z.number().int().min(0).nullable(),
  quality: z.number().int().min(1).max(5).nullable(),
};
const change = z
  .discriminatedUnion("action", [
    z.object({ ...keys, action: z.literal("add"), ...content }).strict(),
    z.object({ ...keys, action: z.literal("edit"), at: z.string().datetime(), ...content }).strict(),
    z.object({ ...keys, action: z.literal("remove") }).strict(),
  ])
  .refine((x) => {
    if (x.action === "remove") return true;
    const span = Date.parse(x.wokeAt) - Date.parse(x.sleptAt);
    return span > 0 && span <= DAY && (x.awakeMinutes ?? 0) * 60000 < span;
  });

/** PUT /api/v1/progress/sleep, one change from the device queue. */
export const changeSleep = mutation(
  200,
  async (tx, userId, req) => {
    const op = parseOrThrow(change, req.body);
    if (!req.get("Idempotency-Key")) throw new HttpError(400, "Operação sem chave.");
    if (op.owner !== userId) throw new HttpError(403, "Conta divergente.");
    const { action, id, owner, salt, at, ...data } = op;
    if (action === "remove") {
      // Already gone on another device is the expected result, not an error.
      await tx.sleepEntry.deleteMany({ where: { id, userId } });
      return { id, action };
    }
    await requireConsent(tx, userId, "sleep", true);
    // Overlapping records from two devices are both kept. The app shows them and the person chooses.
    if (action === "add") await tx.sleepEntry.create({ data: { ...data, id, userId } });
    else {
      // The latest correction prevails, and it never brings back a record deleted on another device.
      const editedAt = new Date(Math.min(Date.parse(at), Date.now()));
      await tx.sleepEntry.updateMany({
        where: { id, userId, OR: [{ editedAt: null }, { editedAt: { lte: editedAt } }] },
        data: { ...data, editedAt },
      });
    }
    return { id, action };
  },
  true,
);
