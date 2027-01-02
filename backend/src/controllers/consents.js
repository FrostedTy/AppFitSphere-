import { z } from "zod";
import prisma from "../lib/prisma.js";
import { env } from "../config/env.js";
import { consentTexts } from "../consents/texts.js";
import { asyncHandler, HttpError, parseOrThrow, uuidSchema } from "../lib/http.js";
import { mutation } from "./workouts.controller.js";

// What each withdrawal can erase.
const records = { body: "bodyWeightEntry", sleep: "sleepEntry", check_in: "checkIn", calories: "calorieAdjustment" };

export const latest = (db, userId, purpose) =>
  db.consent.findFirst({ where: { userId, purpose }, orderBy: [{ recordedAt: "desc" }, { id: "desc" }] });

// Earlier app versions cannot ask. Until CONSENT_REQUIRED is on, only an explicit withdrawal blocks them.
export async function requireConsent(db, userId, purpose, always = env.CONSENT_REQUIRED) {
  const row = await latest(db, userId, purpose);
  if (row ? row.revokedAt : always)
    throw new HttpError(403, "Esta ação precisa da sua autorização.", { code: "CONSENT_REQUIRED" });
}
export const consentFor = (purpose, always) => (req, _res, next) =>
  requireConsent(prisma, req.auth.userId, purpose, always).then(() => next(), next);

export const listConsents = asyncHandler(async (req, res) => {
  const items = await prisma.consent.findMany({
    where: { userId: req.auth.userId, revokedAt: null },
    select: { purpose: true, version: true, acceptedAt: true },
    orderBy: { recordedAt: "asc" },
  });
  res.json({ items });
});

const common = {
  id: uuidSchema,
  owner: uuidSchema,
  purpose: z.enum(Object.keys(consentTexts)),
  at: z.string().datetime(),
};
const change = z.discriminatedUnion("action", [
  z.object({ ...common, action: z.literal("accept"), version: z.number().int().positive() }).strict(),
  z.object({ ...common, action: z.literal("revoke"), erase: z.boolean() }).strict(),
]);
export const changeConsent = mutation(
  200,
  async (tx, userId, req) => {
    const op = parseOrThrow(change, req.body);
    if (!req.get("Idempotency-Key")) throw new HttpError(400, "Operação sem chave.");
    if (op.owner !== userId) throw new HttpError(403, "Conta divergente.");
    const { id, action, purpose } = op;
    // The device may have been offline. Its clock can never place a decision in the future.
    const at = new Date(Math.min(Date.parse(op.at), Date.now()));
    const row = await latest(tx, userId, purpose);
    const active = row && !row.revokedAt ? row : null;
    if (action === "accept") {
      if (!consentTexts[purpose][op.version]) throw new HttpError(400, "Versão desconhecida.");
      // A withdrawal made later on another device prevails over an acceptance that was waiting to be sent.
      const stale = row?.revokedAt > at;
      if (!stale && active?.version !== op.version) {
        if (active) await close(tx, active, at);
        await tx.consent.create({ data: { id, userId, purpose, version: op.version, acceptedAt: at } });
      }
    } else {
      if (op.erase && !records[purpose]) throw new HttpError(400, "Nada a apagar para esta finalidade.");
      // Likewise, a delayed withdrawal keeps what was authorized and saved after it.
      const stale = active?.acceptedAt > at;
      if (active && !stale) await close(tx, active, at);
      if (op.erase)
        await tx[records[purpose]].deleteMany({
          where: { userId, ...(stale ? { createdAt: { lt: active.acceptedAt } } : {}) },
        });
    }
    return { id, action };
  },
  true,
);
const close = (tx, row, at) =>
  tx.consent.update({
    where: { id: row.id },
    data: { revokedAt: new Date(Math.max(at, row.acceptedAt)) },
  });
