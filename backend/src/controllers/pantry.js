import { z } from "zod";
import prisma from "../lib/prisma.js";
import { asyncHandler, HttpError, parseOrThrow, uuidSchema } from "../lib/http.js";
import { mutation } from "./workouts.controller.js";

const DAY = 86400000;
// Each list, at home and to buy. The app stops at 200. The margin lets two devices that were offline send everything.
const MOST = 500;
const FINISHED = 50;
// An item moves between the lists by changing its state, so storing what was bought never duplicates or loses it.
const lists = [["have"], ["buy", "cart"]];
const fields = ["name", "place", "amount", "unit", "labelDate", "openedOn", "note", "foodId"];
const empty = Object.fromEntries(fields.map((k) => [k, null]));

const item = (row) => ({
  id: row.id,
  state: row.state,
  at: row.decidedAt,
  ...Object.fromEntries(fields.map((k) => [k, row[k]])),
  amount: row.amount === null ? null : Number(row.amount),
});

/** GET /api/v1/nutrition/pantry. What the person has at home, what ran out lately and the shopping list. */
export const readPantry = asyncHandler(async (req, res) => {
  const rows = await prisma.pantryItem.findMany({
    where: { userId: req.auth.userId, state: { not: "removed" } },
    orderBy: [{ decidedAt: "desc" }, { id: "asc" }],
  });
  res.json({ items: rows.map(item) });
});

const keys = {
  id: uuidSchema,
  owner: uuidSchema,
  at: z.string().datetime(),
  // Only part of the receipt's digest, never stored. Without it, common names could be guessed.
  salt: uuidSchema,
};
const day = z.string().date();
const change = z.discriminatedUnion("action", [
  z
    .object({
      ...keys,
      action: z.literal("put"),
      state: z.enum(["have", "finished", "buy", "cart"]),
      name: z.string().trim().min(1).max(60),
      // Unknown only while the item was not bought.
      place: z.enum(["fridge", "freezer", "cupboard"]).nullable(),
      amount: z.number().positive().max(100000).multipleOf(0.01).nullable(),
      unit: z.enum(["g", "ml", "un"]).nullable(),
      // As printed on the package, which may bring only the month. The server never fills one in.
      labelDate: z.union([day, z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/)]).nullable(),
      openedOn: day.nullable(),
      note: z.string().trim().min(1).max(200).nullable(),
      foodId: z.number().int().min(1).max(9999).nullable(),
    })
    .strict(),
  z.object({ ...keys, action: z.literal("remove") }).strict(),
]);

/** PUT /api/v1/nutrition/pantry, the current state of one item. The latest decision of the person prevails. */
export const changePantry = mutation(
  200,
  async (tx, userId, req) => {
    const { action, id, owner, at, salt, ...data } = parseOrThrow(change, req.body);
    if (!req.get("Idempotency-Key")) throw new HttpError(400, "Operação sem chave.");
    if (owner !== userId) throw new HttpError(403, "Conta divergente.");
    if (action === "put" && (data.amount === null) !== (data.unit === null))
      throw new HttpError(400, "Quantidade sem unidade.");
    const list = action === "put" && lists.find((x) => x.includes(data.state)),
      shopping = !!list && list !== lists[0];
    if (action === "put" && !shopping && !data.place) throw new HttpError(400, "Item sem local.");
    const where = { userId_id: { userId, id } };
    const row = await tx.pantryItem.findUnique({ where });
    // A device with a fast clock must not win over later changes.
    const decidedAt = new Date(Math.min(Date.parse(at), Date.now()));
    if (row && row.decidedAt > decidedAt) return { id, action };
    // A removed item keeps only its number and the date, so an older change that arrives late does not bring it back.
    const next =
      action === "remove"
        ? { ...empty, state: "removed" }
        : data.state === "finished"
          ? { ...empty, state: "finished", name: data.name, place: data.place, foodId: data.foodId }
          : shopping
            ? // These belong to the package, which was not bought yet.
              { ...data, labelDate: null, openedOn: null }
            : data;
    if (list && !list.includes(row?.state)) {
      const count = await tx.pantryItem.count({ where: { userId, state: { in: list } } });
      if (count >= MOST) throw new HttpError(409, "A lista da sua conta está cheia. Exclua itens para guardar outros.");
    }
    await tx.pantryItem.upsert({
      where,
      update: { ...next, decidedAt },
      create: { ...where.userId_id, ...next, decidedAt },
    });
    if (next.state === "finished") {
      const old = await tx.pantryItem.findMany({
        where: { userId, state: "finished" },
        orderBy: [{ decidedAt: "desc" }, { id: "asc" }],
        skip: FINISHED,
        select: { id: true },
      });
      if (old.length)
        await tx.pantryItem.updateMany({
          where: { userId, id: { in: old.map((x) => x.id) } },
          data: { ...empty, state: "removed" },
        });
    }
    // Long enough for a device left offline.
    await tx.pantryItem.deleteMany({
      where: { userId, state: "removed", decidedAt: { lt: new Date(Date.now() - 180 * DAY) }, NOT: { id } },
    });
    return { id, action };
  },
  true,
);
