import { z } from "zod";
import prisma from "../lib/prisma.js";
import { asyncHandler, parseOrThrow, HttpError, uuidSchema } from "../lib/http.js";
import { mutation, found } from "./workouts.controller.js";
import { requireConsent } from "./consents.js";

const query = (max) => z
  .object({
    limit: z.coerce.number().int().min(1).max(max).default(15),
    before: z.string().datetime().optional(),
    id: uuidSchema.optional(),
  })
  .strict()
  .refine((q) => !!q.before === !!q.id);
export function page(field, fetchRows, serialize, max = 25) {
  const schema = query(max);
  return asyncHandler(async (req, res) => {
    const { limit, before, id } = parseOrThrow(schema, req.query);
    const when = before && new Date(before);
    const rows = await fetchRows({
      where: {
        userId: req.auth.userId,
        ...(field === "finishedAt" ? { finishedAt: { not: null } } : {}),
        ...(when ? { OR: [{ [field]: { lt: when } }, { [field]: when, id: { lt: id } }] } : {}),
      },
      orderBy: [{ [field]: "desc" }, { id: "desc" }],
      take: limit + 1,
    });
    const last = rows[limit - 1];
    res.json({
      items: rows.slice(0, limit).map(serialize),
      next: rows.length > limit ? { before: last[field], id: last.id } : null,
    });
  });
}

// Fetch legacy children in a bounded batch. Native executions already carry their immutable details.
export const history = page(
  "finishedAt",
  async (args) => {
    const rows = await prisma.workout.findMany({
      ...args,
      select: {
        id: true,
        name: true,
        finishedAt: true,
        startedAt: true,
        revision: true,
        notes: true,
        execution: true,
        prescription: true,
        templateId: true,
      },
    });
    const legacy = rows.filter((x) => !x.execution).map((x) => x.id);
    const children = legacy.length
      ? await prisma.workoutExercise.findMany({
          where: { workoutId: { in: legacy }, workout: { userId: args.where.userId } },
          orderBy: { order: "asc" },
          include: { sets: { orderBy: { setNumber: "asc" } } },
        })
      : [];
    return rows.map((w) => ({ ...w, children: children.filter((x) => x.workoutId === w.id) }));
  },
  (w) => {
    if (w.execution) return { run: w.execution, revision: w.revision };
    const p = w.prescription;
    return {
      revision: 0,
      legacy: true,
      run: {
        id: w.id,
        name: w.name,
        started: w.startedAt?.getTime() ?? null,
        ended: w.finishedAt.getTime(),
        notes: w.notes ?? "",
        source: p?.planId
          ? { name: p.planName, planId: p.planId, templateId: w.templateId, version: p.version }
          : undefined,
        items: w.children.map((x) => {
          const snapshot = p?.exercises?.find?.((v) => v.id === x.exerciseId);
          return {
            id: x.id,
            exerciseId: x.exerciseId,
            name: x.exerciseName,
            group: x.muscleGroup,
            mode: snapshot?.tracking ?? null,
            secondary: snapshot?.secondary ?? [],
            notes: x.notes ?? "",
            targets: [],
            sets: x.sets.map(
              ({ id, completed, createdAt, workoutExerciseId, setNumber, weightKg, ...data }) => ({
                id,
                done: completed,
                data: { ...data, weightKg: weightKg == null ? null : Number(weightKg) },
              }),
            ),
          };
        }),
      },
    };
  },
);

export const body = page(
  "measuredAt",
  (args) => prisma.bodyWeightEntry.findMany(args),
  ({ id, measuredAt, weightKg, measurements, notes }) => ({
    id,
    measuredAt,
    weightKg: weightKg == null ? null : Number(weightKg),
    measurements: measurements ?? {},
    notes,
  }),
);

const measurements = z
  .object(
    Object.fromEntries(
      [
        "waist",
        "abdomen",
        "chest",
        "hips",
        "armR",
        "armL",
        "forearmR",
        "forearmL",
        "thighR",
        "thighL",
        "calfR",
        "calfL",
        "shoulders",
        "neck",
      ].map((k) => [k, z.number().min(1).max(400).multipleOf(0.01).optional()]),
    ),
  )
  .strict();
const keys = { id: uuidSchema, owner: uuidSchema };
const change = z.discriminatedUnion("action", [
  z.object({ ...keys, action: z.literal("remove") }).strict(),
  z
    .object({
      ...keys,
      action: z.literal("add"),
      // Only part of the receipt's digest, never stored. Installed versions do not send it.
      salt: uuidSchema.optional(),
      weightKg: z.number().min(20).max(500).multipleOf(0.01).nullable(),
      measurements,
      notes: z.string().max(500).nullable(),
      measuredAt: z
        .string()
        .datetime()
        .refine((x) => Number.isFinite(Date.parse(x)) && Date.parse(x) <= Date.now() + 60000),
    })
    .strict(),
]);
export const changeBody = mutation(
  200,
  async (tx, userId, req) => {
    const op = parseOrThrow(change, req.body);
    if (!req.get("Idempotency-Key")) throw new HttpError(400, "Operação sem chave.");
    if (op.owner !== userId) throw new HttpError(403, "Conta divergente.");
    const { action, id, owner, salt, ...data } = op;
    if (action === "remove") {
      const row = await tx.bodyWeightEntry.deleteMany({ where: { userId, id } });
      found(row.count);
    } else {
      if (data.weightKg == null && !Object.keys(data.measurements).length)
        throw new HttpError(400, "Inclua uma medida.");
      await requireConsent(tx, userId, "body");
      await tx.bodyWeightEntry.create({ data: { ...data, userId, id } });
    }
    return { id, action };
  },
  true,
);

export const schedule = asyncHandler(async (req, res) => {
  const plan = await prisma.trainingPlan.findFirst({
    where: { userId: req.auth.userId, active: true, archivedAt: null },
    select: {
      id: true,
      name: true,
      version: true,
      available: true,
      workouts: {
        where: { archivedAt: null },
        select: { id: true, name: true, weekdays: true },
        orderBy: { position: "asc" },
      },
    },
  });
  res.json({ plan });
});
