import { Router } from "express";
import { z } from "zod";
import prisma from "../lib/prisma.js";
import { asyncHandler, HttpError, parseOrThrow, uuidSchema, paginationFromQuery } from "../lib/http.js";
import { options } from "../catalog/data.js";
import { rankAlternatives } from "../catalog/compatibility.js";
import { poolIds, suggest } from "../catalog/generator.js";
import { advise, defaultStep, loadFields, notice, version as rules } from "../catalog/progression.js";
import { env } from "../config/env.js";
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
  const week = (rows) => JSON.stringify(rows.map((w) => [w.id, [...w.weekdays].sort()]).filter((x) => x[1].length).sort());
  const moved = old && week(old.workouts) !== week(workouts);
  const plan = old
    ? await db.trainingPlan.update({
        where: { id: old.id, userId },
        data: { ...data, version: { increment: 1 }, ...(moved && { scheduledAt: new Date() }) },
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
        // Weeks before the plan was in use say nothing about its days.
        ...(action === "activate" && !p.active && { scheduledAt: new Date() }),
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
const profileFields = {
  goal: z.enum(["hypertrophy", "strength", "endurance", "conditioning", "habit"]).nullable(),
  days,
  minutes: z.number().int().min(10).max(240).nullable(),
  places: z.array(z.enum(["gym", "home", "outdoor"])).max(3).refine(unique),
};
const profileInput = z
  .object({
    owner: uuid,
    version: z.number().int().nonnegative(),
    ...profileFields,
    experience: settings.shape.experience,
    equipment: settings.shape.equipment,
  })
  .strict();
const emptyProfile = { goal: null, days: [], minutes: null, places: [] };
// One versioned document per account, so both screens edit the same equipment and experience.
async function trainingOptions(db, userId) {
  const row = await db.user.findUniqueOrThrow({
    where: { id: userId },
    select: { trainingOptions: true },
  });
  return row.trainingOptions ?? { version: 0, equipment: null, experience: null, entries: [] };
}
const saveOptions = (db, id, data) =>
  db.user.update({ where: { id }, data: { trainingOptions: data }, select: { id: true } });
// Older apps send this response back to a strict endpoint, so the profile stays out of it.
async function prefs(db, userId) {
  const { profile: _profile, steps: _steps, ...p } = await trainingOptions(db, userId);
  return p;
}
get("/profile", async (db, u) => {
  const { version, equipment, experience, profile } = await trainingOptions(db, u);
  return { version, ...emptyProfile, ...profile, experience, equipment };
});
r.put(
  "/profile/save",
  mutation(
    200,
    async (db, userId, req) => {
      const { owner, version, equipment, experience, ...profile } = parseOrThrow(profileInput, req.body);
      if (!req.get("Idempotency-Key")) invalid("Operação sem chave.");
      if (owner !== userId) throw new HttpError(403, "Conta divergente.");
      const current = await trainingOptions(db, userId);
      if (version !== current.version) conflict("Perfil alterado em outro lugar. Escolha qual versão manter.");
      await saveOptions(db, userId, { ...current, version: version + 1, equipment, experience, profile });
      return { version: version + 1 };
    },
    true,
  ),
);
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
    const current = await trainingOptions(db, userId);
    if (p.version !== current.version)
      conflict("Preferências alteradas. Reabra para atualizar.");
    if (
      (await db.exercise.count({
        where: { ...visible(userId), id: { in: p.entries.map((x) => x.exerciseId) } },
      })) !== p.entries.length
    )
      throw new HttpError(404, "Exercício indisponível.");
    p.version++;
    await saveOptions(db, userId, { ...current, ...p });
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
// Only suggests. Nothing is saved: the person reviews the draft and saves it as any other plan.
get("/suggestion", async (db, userId) => {
  if (!env.PLAN_SUGGESTIONS) return { status: "unavailable" };
  const [{ profile, experience, equipment, entries }, favorites, rows] = await Promise.all([
    trainingOptions(db, userId),
    db.exerciseFavorite.findMany({ where: { userId, exerciseId: { in: poolIds } }, select: { exerciseId: true } }),
    db.exercise.findMany({
      where: { id: { in: poolIds }, official: true, archivedAt: null },
      select: { id: true },
    }),
  ]);
  return suggest(
    { ...profile, experience, equipment },
    {
      blocked: entries.map((x) => x.exerciseId),
      favorites: favorites.map((x) => x.exerciseId),
      available: rows.map((x) => x.id),
    },
  );
});
// Last two finished workouts of each exercise, kept apart by workout of the plan. Warm-ups stay out.
const recent = (db, userId, templateIds) => db.$queryRaw`
  SELECT * FROM (
    SELECT w.id, w.template_id AS "templateId", w.finished_at AS at, e.exercise_id AS "exerciseId",
      count(DISTINCT e.id) > 1 AS repeated,
      json_agg(json_build_object('repetitions', s.repetitions, 'seconds', s.seconds, 'weightKg', s.weight_kg,
        'addedKg', s.added_kg, 'assistanceKg', s.assistance_kg, 'rir', s.rir, 'rpe', s.rpe)
        ORDER BY e."order", s.set_number) AS sets,
      row_number() OVER (PARTITION BY w.template_id, e.exercise_id ORDER BY w.finished_at DESC, w.id DESC) AS n
    FROM workouts w
    JOIN workout_exercises e ON e.workout_id = w.id
    JOIN workout_sets s ON s.workout_exercise_id = e.id AND s.completed AND s.kind = 'work'
    WHERE w.user_id = ${userId}::uuid AND w.template_id = ANY(${templateIds}::uuid[]) AND w.finished_at IS NOT NULL
    GROUP BY w.id, e.exercise_id
  ) x WHERE n <= 2 ORDER BY n`;
const pick = (keys, s) => Object.fromEntries(keys.map((k) => [k, s[k] ?? null]));
// Whether every work set of the plan has exactly these values.
const matches = (sets, values) =>
  sets.length > 0 && sets.every((s) => Object.entries(values).every(([k, v]) => (cleanSet(s)[k] ?? null) === v));
const workSets = (item) => item.sets.filter((s) => s.kind === "work");
async function progression(db, userId, plan) {
  const key = (...ids) => ids.join();
  const history = Map.groupBy(
    await recent(db, userId, plan.workouts.map((w) => w.id)),
    (x) => key(x.templateId, x.exerciseId),
  );
  const { steps = {} } = await trainingOptions(db, userId);
  // Oldest first, so the latest one of each exercise stays in the map.
  const adjusted = new Map(
    (
      await db.loadAdjustment.findMany({
        where: { userId, planId: plan.id, undoneAt: null },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      })
    ).map((x) => [key(x.templateId, x.exerciseId), x]),
  );
  const now = Date.now();
  return {
    status: "ready",
    version: rules,
    notice,
    planId: plan.id,
    planVersion: plan.version,
    workouts: plan.workouts.map((w) => ({
      workoutId: w.id,
      exercises: w.exercises.map((item) => {
        const { exerciseId, exercise, order, sets } = item;
        const sessions = history.get(key(w.id, exerciseId)) ?? [];
        const step = steps[exerciseId] ?? defaultStep(exercise.equipment);
        const change = adjusted.get(key(w.id, exerciseId));
        const repeated = w.exercises.filter((x) => x.exerciseId === exerciseId).length > 1;
        const advice = advise({
          tracking: exercise.tracking,
          equipment: exercise.equipment,
          archived: !!exercise.archivedAt,
          repeated,
          sets: sets.map(cleanSet),
          sessions,
          now,
          step,
        });
        const option = advice.options[0]?.set;
        const undoable =
          !repeated && sessions.some((s) => s.id === change?.basedOn) && matches(workSets(item), change.after);
        return {
          exerciseId,
          order,
          // The app hides the suggestion when it holds a newer workout that was not sent yet.
          basedOn: sessions.map(({ id, at }) => ({ workoutId: id, at })),
          ...(exercise.tracking in loadFields && { step }),
          ...(undoable && { saved: { id: change.id, before: change.before, after: change.after } }),
          ...(option && { planned: pick(Object.keys(option), cleanSet(workSets(item)[0])) }),
          // After a new target is saved, the next suggestion waits for the next workout.
          ...(change && change.basedOn === sessions[0]?.id
            ? {
                action: "none",
                reason: "saved",
                text: "Você já mudou a meta deste exercício. A próxima sugestão vem depois do próximo treino.",
                options: [],
              }
            : advice),
        };
      }),
    })),
  };
}
// The change can go back while the workout is still on the new day and nobody took the old one.
const reversible = (plan, x) =>
  plan.workouts.some((w) => w.id === x.templateId && w.weekdays.includes(x.toDay)) &&
  !plan.workouts.some((w) => w.weekdays.includes(x.fromDay));
// What the app needs to follow the week by itself, without internet. Local days belong to the device,
// so the workouts go as instants: four whole weeks, the current one and the time zones.
async function week(db, userId, plan) {
  const ago = (n) => new Date(Date.now() - n * 86400000);
  const [done, moved] = await Promise.all([
    db.workout.findMany({
      where: {
        userId,
        finishedAt: { gte: ago(37) },
        exercises: { some: { sets: { some: { completed: true } } } },
      },
      orderBy: { finishedAt: "desc" },
      take: 500,
      select: { id: true, templateId: true, startedAt: true, finishedAt: true },
    }),
    db.dayChange.findFirst({
      where: { userId, planId: plan.id, undoneAt: null, createdAt: { gte: ago(14) } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    }),
  ]);
  return {
    asOf: new Date(),
    since: plan.scheduledAt,
    done: done.map((x) => ({ id: x.id, workoutId: x.templateId, at: x.startedAt ?? x.finishedAt })),
    ...(moved &&
      reversible(plan, moved) && {
        moved: { id: moved.id, workoutId: moved.templateId, from: moved.fromDay, to: moved.toDay },
      }),
  };
}
// Only suggests, like the route above. The plan changes only when the person saves it.
get("/:id/progression", async (db, userId, req) => {
  if (!env.LOAD_SUGGESTIONS) return { status: "unavailable" };
  const plan = await detail(db, userId, req.params.id);
  return { ...(await progression(db, userId, plan)), week: await week(db, userId, plan) };
});
// The same value goes to every work set. Warm-ups, rest and notes stay as they are.
async function applyTarget(db, userId, plan, item, templateId, values) {
  for (const s of workSets(item)) {
    const next = target.safeParse({ ...pick(Object.keys(target.shape), cleanSet(s)), ...values });
    if (!next.success) invalid("Confira o valor da meta.");
    validateMode(next.data, item.exercise.tracking);
  }
  await db.setPrescription.updateMany({ where: { itemId: item.id, kind: "work" }, data: values });
  await db.workoutTemplate.update({ where: { id: templateId, userId }, data: { version: { increment: 1 } } });
  const { version } = await db.trainingPlan.update({
    where: { id: plan.id, userId },
    data: { version: { increment: 1 } },
  });
  return version;
}
const accepted = check.extend({
  workoutId: uuid,
  exerciseId: uuid,
  basedOn: uuid,
  kind: z.enum(["save", "keep", "lower", "up"]),
  set: z.partialRecord(z.enum(["weightKg", "addedKg", "assistanceKg", "repetitions", "maxReps", "seconds"]), z.number()),
});
const stale = () => conflict("A sugestão mudou. Confira a atual antes de salvar.");
r.post(
  "/:id/progression",
  mutation(
    200,
    async (db, userId, req) => {
      if (!env.LOAD_SUGGESTIONS) conflict("As sugestões de carga estão desligadas.");
      if (!req.get("Idempotency-Key")) invalid("Operação sem chave.");
      const { workoutId, exerciseId, basedOn, kind, set } = parseOrThrow(accepted, req.body);
      const plan = await current(db, userId, req);
      const answer = await progression(db, userId, plan);
      const row = answer.workouts.find((w) => w.workoutId === workoutId)?.exercises.find((e) => e.exerciseId === exerciseId);
      const option = row?.options.find((o) => o.kind === kind);
      if (!option || row.basedOn[0].workoutId !== basedOn) stale();
      // The person may change the value, never which values the suggestion covers.
      if (Object.keys(set).sort().join() !== Object.keys(option.set).sort().join()) invalid("Confira o valor da meta.");
      const item = plan.workouts.find((w) => w.id === workoutId).exercises.find((e) => e.exerciseId === exerciseId);
      if (matches(workSets(item), set)) conflict("A ficha já está com esse valor.");
      const planVersion = await applyTarget(db, userId, plan, item, workoutId, set);
      const { id } = await db.loadAdjustment.create({
        data: {
          userId,
          planId: plan.id,
          templateId: workoutId,
          exerciseId,
          basedOn,
          kind,
          rule: rules,
          before: row.planned,
          after: set,
        },
      });
      return { id, planVersion };
    },
    true,
  ),
);
r.post(
  "/:id/progression/undo",
  mutation(
    200,
    async (db, userId, req) => {
      const { adjustmentId } = parseOrThrow(check.extend({ adjustmentId: uuid }), req.body);
      if (!req.get("Idempotency-Key")) invalid("Operação sem chave.");
      const plan = await current(db, userId, req);
      const change = found(
        await db.loadAdjustment.findFirst({ where: { id: adjustmentId, userId, planId: plan.id, undoneAt: null } }),
      );
      const items =
        plan.workouts
          .find((w) => w.id === change.templateId)
          ?.exercises.filter((e) => e.exerciseId === change.exerciseId) ?? [];
      if (items.length !== 1 || !matches(workSets(items[0]), change.after))
        conflict("Você mudou este exercício depois. Para não perder a mudança, ajuste pela ficha.");
      const planVersion = await applyTarget(db, userId, plan, items[0], change.templateId, change.before);
      await db.loadAdjustment.update({ where: { id: change.id, userId }, data: { undoneAt: new Date() } });
      return { id: change.id, planVersion };
    },
    true,
  ),
);
const dayNumber = z.number().int().min(1).max(7);
async function moveDay(db, userId, plan, templateId, from, to, available) {
  const { weekdays } = plan.workouts.find((w) => w.id === templateId);
  await db.workoutTemplate.update({
    where: { id: templateId, userId },
    data: { weekdays: [...weekdays.filter((d) => d !== from), to].sort(), version: { increment: 1 } },
  });
  const { version } = await db.trainingPlan.update({
    where: { id: plan.id, userId },
    data: { available: [...new Set(available)].sort(), scheduledAt: new Date(), version: { increment: 1 } },
  });
  return version;
}
r.post(
  "/:id/days",
  mutation(
    200,
    async (db, userId, req) => {
      if (!env.LOAD_SUGGESTIONS) conflict("As sugestões da semana estão desligadas.");
      if (!req.get("Idempotency-Key")) invalid("Operação sem chave.");
      // The rule runs in the app, which tells its version.
      const { workoutId, from, to, rule } = parseOrThrow(
        check.extend({ workoutId: uuid, from: dayNumber, to: dayNumber, rule: z.number().int().min(1).max(1000) }),
        req.body,
      );
      const plan = await current(db, userId, req);
      const block = found(plan.workouts.find((w) => w.id === workoutId));
      if (!block.weekdays.includes(from)) conflict("Este treino não está mais nesse dia.");
      if (plan.workouts.some((w) => w.weekdays.includes(to))) conflict("Esse dia já tem treino na ficha.");
      const planVersion = await moveDay(db, userId, plan, workoutId, from, to, [...plan.available, to]);
      const { id } = await db.dayChange.create({
        data: {
          userId,
          planId: plan.id,
          templateId: workoutId,
          fromDay: from,
          toDay: to,
          opened: !plan.available.includes(to),
          rule,
        },
      });
      return { id, planVersion };
    },
    true,
  ),
);
r.post(
  "/:id/days/undo",
  mutation(
    200,
    async (db, userId, req) => {
      const { changeId } = parseOrThrow(check.extend({ changeId: uuid }), req.body);
      if (!req.get("Idempotency-Key")) invalid("Operação sem chave.");
      const plan = await current(db, userId, req);
      const x = found(
        await db.dayChange.findFirst({ where: { id: changeId, userId, planId: plan.id, undoneAt: null } }),
      );
      if (!reversible(plan, x)) conflict("Os dias da ficha mudaram depois. Para não perder a mudança, ajuste pela ficha.");
      const available = [...plan.available.filter((d) => !x.opened || d !== x.toDay), x.fromDay];
      const planVersion = await moveDay(db, userId, plan, x.templateId, x.toDay, x.fromDay, available);
      await db.dayChange.update({ where: { id: x.id, userId }, data: { undoneAt: new Date() } });
      return { id: x.id, planVersion };
    },
    true,
  ),
);
// The smallest increase this person has for an exercise. It is kept apart from the versioned answers.
r.put(
  "/progression/step",
  mutation(200, async (db, userId, req) => {
    const { exerciseId, step } = parseOrThrow(
      z.object({ exerciseId: uuid, step: z.number().min(0.1).max(50).multipleOf(0.01).nullable() }).strict(),
      req.body,
    );
    const move = found(
      await db.exercise.findFirst({ where: { ...visible(userId), id: exerciseId }, select: { tracking: true } }),
    );
    if (!(move.tracking in loadFields)) invalid("Este exercício não usa carga.");
    const options = await trainingOptions(db, userId);
    const { [exerciseId]: _old, ...steps } = options.steps ?? {};
    if (step != null) steps[exerciseId] = step;
    if (Object.keys(steps).length > 500) invalid("Limite de 500 exercícios com passo próprio.");
    await saveOptions(db, userId, { ...options, steps });
    return { exerciseId, step };
  }),
);
get("/:id", (db, userId, req) => detail(db, userId, req.params.id));
