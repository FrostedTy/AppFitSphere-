import { Router } from "express";
import { z } from "zod";
import prisma from "../lib/prisma.js";
import { asyncHandler, HttpError, parseOrThrow, uuidSchema, paginationFromQuery } from "../lib/http.js";
import { options } from "../catalog/data.js";
import { rankAlternatives } from "../catalog/compatibility.js";
import {
  mutation,
  found,
  conflict,
  visible,
  idOf,
  snapshot,
  serializeWorkout,
  workoutInclude,
  setFields,
} from "./workouts.controller.js";

export const plansRouter = Router();
const r = plansRouter;
const get = (path, fn) =>
  r.get(
    path,
    asyncHandler(async (req, res) => res.json(await fn(prisma, req.auth.userId, req))),
  );
const unique = (xs) => new Set(xs).size === xs.length;
const days = z.array(z.number().int().min(1).max(7)).max(7).refine(unique);
const name = z.string().trim().min(1).max(120);
const notes = z.string().max(2000).nullish();
const version = z.number().int().positive();
const uuid = uuidSchema.transform((s) => s.toLowerCase());
const invalid = (msg) => {
  throw new HttpError(400, msg);
};
const kg = z.number().min(0).max(2000).multipleOf(0.01).nullish();
export const target = setFields
  .extend({
    kind: z.enum(["work", "warmup", "drop", "other"]).default("work"),
    notes,
    maxReps: z.number().int().min(1).max(1000).nullish(),
    weightKg: kg,
    seconds: z.number().int().min(1).max(86400).nullish(),
    meters: z.number().positive().max(1000000).nullish(),
    addedKg: kg,
    assistanceKg: kg,
    bodyweight: z.boolean().nullish(),
  })
  .strict()
  .refine((s) => s.maxReps == null || (s.repetitions != null && s.maxReps >= s.repetitions))
  .refine(
    (s) =>
      [s.weightKg, s.addedKg, s.assistanceKg].filter((x) => x != null).length <= 1 &&
      !(s.bodyweight && s.weightKg != null),
  );
const exercise = z.object({ exerciseId: uuid, notes, sets: z.array(target).max(100) }).strict();
const block = z
  .object({ id: uuid.optional(), name, notes, weekdays: days, exercises: z.array(exercise).max(100) })
  .strict();
export const planDraft = z
  .object({
    name,
    description: notes,
    goal: notes,
    notes,
    split: z.string().max(60).nullish(),
    available: days,
    workouts: z.array(block).max(14),
  })
  .strict();
const check = z.object({ version }).strict();
const include = {
  workouts: {
    where: { archivedAt: null },
    orderBy: { position: "asc" },
    include: {
      exercises: {
        orderBy: { order: "asc" },
        include: {
          sets: { orderBy: { setNumber: "asc" } },
          exercise: {
            select: {
              id: true,
              name: true,
              muscleGroup: true,
              secondary: true,
              equipment: true,
              tracking: true,
              archivedAt: true,
              instructions: true,
            },
          },
        },
      },
    },
  },
};
const detail = async (db, userId, id) =>
  found(await db.trainingPlan.findFirst({ where: { id: idOf(id), userId }, include }));
const current = async (db, userId, req, archived = false) => {
  const p = await detail(db, userId, req.params.id);
  if (p.version !== req.body?.version || !!p.archivedAt !== archived)
    conflict("Ficha alterada. Reabra a versão atual antes de continuar.");
  return p;
};
const cleanSet = ({ id, itemId, setNumber, weightKg, ...s }) => ({
  ...s,
  weightKg: weightKg == null ? null : Number(weightKg),
});
const copyBlocks = (p) =>
  p.workouts.map(({ name, notes, weekdays, exercises }) => ({
    name,
    notes,
    weekdays,
    exercises: exercises.map(({ exerciseId, notes, sets }) => ({
      exerciseId,
      notes,
      sets: sets.map(cleanSet),
    })),
  }));
export function validateMode(s, mode) {
  const timed = mode === "Tempo",
    distance = mode === "Distância";
  if (
    mode &&
    (((timed || distance) && s.repetitions != null) ||
      (!distance && s.meters != null) ||
      (mode !== "Carga e repetições" && !timed && !distance && s.weightKg != null) ||
      (mode === "Carga e repetições" && s.bodyweight) ||
      (s.addedKg != null &&
        !["Carga adicional e repetições", "Peso corporal e repetições", "Tempo", "Distância"].includes(
          mode,
        )) ||
      (s.assistanceKg != null && !["Assistência e repetições", "Peso corporal e repetições"].includes(mode)))
  )
    invalid("Métrica incompatível com o exercício.");
}
async function save(db, userId, draft, old) {
  const { workouts, ...data } = draft;
  const ids = workouts.map((w) => w.id).filter(Boolean);
  if (!unique(ids) || ids.some((id) => !old?.workouts.some((w) => w.id === id))) invalid("Treino inválido.");
  const assigned = workouts.flatMap((w) => w.weekdays);
  if (!unique(assigned) || assigned.some((d) => !data.available.includes(d)))
    invalid("Use um treino por dia disponível.");
  const items = workouts.flatMap((w) => w.exercises);
  if (items.reduce((n, i) => n + i.sets.length, 0) > 1500 || items.length > 350)
    invalid("Limite de 350 exercícios e 1500 séries por ficha.");
  const keys = [...new Set(items.map((i) => i.exerciseId))];
  const rows = await db.exercise.findMany({
    where: { ...visible(userId), id: { in: keys } },
    select: { id: true, tracking: true },
  });
  if (rows.length !== keys.length) throw new HttpError(404, "Exercício indisponível. Revise a ficha.");
  const modes = new Map(rows.map((e) => [e.id, e.tracking]));
  for (const i of items) for (const s of i.sets) validateMode(s, modes.get(i.exerciseId));
  const plan = old
    ? await db.trainingPlan.update({
        where: { id: old.id, userId },
        data: { ...data, version: { increment: 1 } },
      })
    : await db.trainingPlan.create({ data: { userId, ...data } });
  if (old)
    await db.workoutTemplate.updateMany({
      where: { planId: plan.id, userId, id: { notIn: ids }, archivedAt: null },
      data: { archivedAt: new Date() },
    });
  for (const [position, { id, exercises, ...value }] of workouts.entries()) {
    const info = { ...value, position };
    const w = id
      ? await db.workoutTemplate.update({
          where: { id, userId, planId: plan.id },
          data: { ...info, version: { increment: 1 } },
        })
      : await db.workoutTemplate.create({ data: { userId, planId: plan.id, ...info } });
    if (id) await db.templateExercise.deleteMany({ where: { templateId: id } });
    if (exercises.length) {
      const added = await db.templateExercise.createManyAndReturn({
        data: exercises.map(({ exerciseId, notes }, order) => ({
          exerciseId,
          notes,
          order,
          templateId: w.id,
        })),
      });
      const sets = added.flatMap(({ id, order }) =>
        exercises[order].sets.map((s, i) => ({ ...s, itemId: id, setNumber: i + 1 })),
      );
      if (sets.length) await db.setPrescription.createMany({ data: sets });
    }
  }
  return detail(db, userId, plan.id);
}
get("/", async (db, userId, req) => {
  const { limit, offset } = paginationFromQuery(req.query);
  return db.trainingPlan.findMany({
    where: { userId },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    take: limit,
    skip: offset,
    include: {
      workouts: {
        where: { archivedAt: null },
        select: { id: true, name: true, weekdays: true },
        orderBy: { position: "asc" },
      },
    },
  });
});
r.post(
  "/",
  mutation(201, (db, u, req) => save(db, u, parseOrThrow(planDraft, req.body))),
);
r.put(
  "/:id",
  mutation(200, async (db, u, req) => {
    const { version: expected, ...draft } = parseOrThrow(planDraft.extend({ version }), req.body);
    return save(db, u, draft, await current(db, u, req));
  }),
);
r.post(
  "/:id/duplicate",
  mutation(201, async (db, u, req) => {
    parseOrThrow(check, req.body);
    const p = await current(db, u, req);
    return save(db, u, {
      name: p.name.slice(0, 112) + " • cópia",
      description: p.description,
      notes: p.notes,
      goal: p.goal,
      split: p.split,
      available: p.available,
      workouts: copyBlocks(p),
    });
  }),
);
r.post(
  "/:id/state",
  mutation(200, async (db, userId, req) => {
    const { action } = parseOrThrow(
      check.extend({ action: z.enum(["archive", "restore", "activate", "deactivate", "delete"]) }),
      req.body,
    );
    const p = await current(db, userId, req, ["restore", "delete"].includes(action));
    if (action === "delete") {
      if (await db.workout.count({ where: { template: { planId: p.id } } }))
        conflict("Esta ficha possui sessões. Mantenha-a arquivada.");
      await db.trainingPlan.delete({ where: { id: p.id, userId } });
      return { deleted: true };
    }
    if (action === "activate")
      await db.trainingPlan.updateMany({
        where: { userId, active: true, id: { not: p.id } },
        data: { active: null, version: { increment: 1 } },
      });
    return db.trainingPlan.update({
      where: { id: p.id, userId },
      data: {
        version: { increment: 1 },
        active: action === "activate" ? true : null,
        archivedAt: action === "archive" ? new Date() : null,
      },
    });
  }),
);
r.post(
  "/:id/sessions",
  mutation(201, async (db, userId, req) => {
    const { workoutId } = parseOrThrow(check.extend({ workoutId: uuid }), req.body);
    const p = await current(db, userId, req);
    const w = found(p.workouts.find((w) => w.id === workoutId));
    if (!w.exercises.length || w.exercises.some((i) => i.exercise.archivedAt))
      conflict("Inclua exercícios ativos antes de iniciar.");
    const prescription = {
      planId: p.id,
      version: p.version,
      planName: p.name,
      workout: w.name,
      notes: w.notes,
      exercises: w.exercises.map((i) => ({ ...i.exercise, notes: i.notes, sets: i.sets.map(cleanSet) })),
    };
    return serializeWorkout(
      await db.workout.create({
        data: {
          userId,
          name: w.name,
          notes: w.notes,
          templateId: w.id,
          templateVersion: w.version,
          startedAt: new Date(),
          prescription,
          exercises: {
            create: w.exercises.map((i) => ({ ...snapshot(i.exercise), notes: i.notes, order: i.order })),
          },
        },
        include: workoutInclude,
      }),
    );
  }),
);

const equipment = z.array(z.enum(options.equipment)).max(options.equipment.length).refine(unique);
const preference = z
  .object({
    exerciseId: uuid,
    kind: z.enum(["reject", "avoid", "restrict"]),
    reason: z.enum(["dislike", "variation", "equipment", "other"]).nullish(),
  })
  .strict();
const settings = z
  .object({
    version: z.number().int().nonnegative(),
    equipment: equipment.nullable(),
    experience: z.enum(options.difficulty).nullable(),
    entries: z
      .array(preference)
      .max(500)
      .refine((xs) => unique(xs.map((x) => x.exerciseId))),
  })
  .strict();
async function prefs(db, userId) {
  const { trainingOptions } = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { trainingOptions: true },
  });
  return trainingOptions ?? { version: 0, equipment: null, experience: null, entries: [] };
}
get("/preferences", async (db, u) => {
  const p = await prefs(db, u);
  const rows = await db.exercise.findMany({
    where: { ...visible(u), id: { in: p.entries.map((x) => x.exerciseId) } },
    select: { id: true, name: true },
  });
  const names = new Map(rows.map((x) => [x.id, x.name]));
  return {
    ...p,
    entries: p.entries
      .filter((x) => names.has(x.exerciseId))
      .map((x) => ({ ...x, name: names.get(x.exerciseId) })),
  };
});
r.put(
  "/preferences/save",
  mutation(200, async (db, userId, req) => {
    const p = parseOrThrow(settings, req.body);
    if (p.version !== (await prefs(db, userId)).version)
      conflict("Preferências alteradas. Reabra para atualizar.");
    if (
      (await db.exercise.count({
        where: { ...visible(userId), id: { in: p.entries.map((x) => x.exerciseId) } },
      })) !== p.entries.length
    )
      throw new HttpError(404, "Exercício indisponível.");
    p.version++;
    await db.user.update({ where: { id: userId }, data: { trainingOptions: p }, select: { id: true } });
    return p;
  }),
);
r.post(
  "/alternatives",
  asyncHandler(async (req, res) => {
    const userId = req.auth.userId;
    const { exerciseId, blocked, reason } = parseOrThrow(
      z
        .object({
          exerciseId: uuid,
          blocked: equipment,
          reason: z.enum(["dislike", "missing", "busy", "variation", "discomfort", "other"]),
        })
        .strict(),
      req.body,
    );
    const origin = found(await prisma.exercise.findFirst({ where: { ...visible(userId), id: exerciseId } }));
    if (reason === "discomfort") return res.json([]);
    if (["busy", "missing"].includes(reason) && !blocked.length)
      invalid("Indique o equipamento indisponível.");
    const p = await prefs(prisma, userId);
    const rows = await prisma.exercise.findMany({
      where: { ...visible(userId), muscleGroup: origin.muscleGroup, pattern: { not: null } },
      include: { favorites: { where: { userId }, select: { exerciseId: true } } },
    });
    const usable = rows.filter((e) => !e.equipment.some((k) => blocked.includes(k)));
    const ranked = rankAlternatives(origin, usable, {
      userId,
      available: p.equipment ?? undefined,
      allowedDifficulties: p.experience
        ? options.difficulty.slice(0, options.difficulty.indexOf(p.experience) + 1)
        : undefined,
      excluded: p.entries.filter((x) => x.kind !== "restrict").map((x) => x.exerciseId),
      restricted: p.entries.filter((x) => x.kind === "restrict").map((x) => x.exerciseId),
      favorites: rows.filter((e) => e.favorites.length).map((e) => e.id),
    });
    const byId = new Map(usable.map((e) => [e.id, e]));
    const seen = new Map();
    const result = [];
    for (const a of ranked) {
      const e = byId.get(a.id);
      const tier = a.compatible
        ? e.tracking === origin.tracking && e.biomechanics?.stability === origin.biomechanics?.stability
          ? "similar"
          : "limited"
        : e.pattern !== origin.pattern && e.secondary.some((k) => origin.secondary.includes(k))
          ? "focus"
          : "limited";
      if ((seen.get(tier) ?? 0) >= 6) continue;
      seen.set(tier, (seen.get(tier) ?? 0) + 1);
      result.push({
        id: e.id,
        name: e.name,
        equipment: e.equipment,
        tracking: e.tracking,
        tier,
        reasons: a.reasons,
        differences: a.differences,
      });
    }
    res.json(result);
  }),
);
get("/:id", (db, userId, req) => detail(db, userId, req.params.id));
