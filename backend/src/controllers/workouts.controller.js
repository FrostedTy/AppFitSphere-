import { createHash } from "node:crypto";
import { options, terms } from "../catalog/data.js";
import { searchCatalog, present, withFavorite } from "../catalog/query.js";
import { z } from "zod";
import prisma from "../lib/prisma.js";
import { asyncHandler, HttpError, parseOrThrow, uuidSchema } from "../lib/http.js";

const dateTimeSchema = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));

const workoutCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    split: z.string().trim().max(20).nullable().optional(),
    scheduledAt: dateTimeSchema.nullable().optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
  })
  .strict();

const workoutUpdateSchema = workoutCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Informe ao menos um campo para atualizar.");

const exerciseCreateSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    muscleGroup: z.string().trim().max(80).nullable().optional(),
    equipment: z
      .array(z.enum(options.equipment))
      .max(12)
      .refine((v) => new Set(v).size === v.length)
      .optional(),
    instructions: z.string().trim().max(5000).nullable().optional(),
  })
  .strict();

const exerciseUpdateSchema = exerciseCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Informe ao menos um campo para atualizar.");

const addWorkoutExerciseSchema = z
  .object({
    exerciseId: z.string().uuid(),
    order: z.number().int().min(0).max(500).optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
  })
  .strict();

const updateWorkoutExerciseSchema = z
  .object({
    order: z.number().int().min(0).max(500).optional(),
    notes: z.string().trim().max(5000).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Informe ao menos um campo para atualizar.");

const setCreateSchema = z
  .object({
    setNumber: z.number().int().min(1).max(100),
    repetitions: z.number().int().min(1).max(1000).nullable().optional(),
    weightKg: z.number().finite().min(0).max(2000).nullable().optional(),
    restSeconds: z.number().int().min(0).max(86_400).nullable().optional(),
    rir: z.number().int().min(0).max(10).nullable().optional(),
    rpe: z.number().min(1).max(10).nullable().optional(),
    completed: z.boolean().optional(),
  })
  .strict();

const setUpdateSchema = setCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Informe ao menos um campo para atualizar.");

const pageSchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).max(100000).default(0),
  })
  .strict();
const workoutListQuerySchema = z
  .object({
    from: dateTimeSchema.optional(),
    to: dateTimeSchema.optional(),
    status: z.enum(["scheduled", "in_progress", "completed"]).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).max(100_000).default(0),
  })
  .strict()
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: "O parâmetro from deve ser anterior ou igual a to.",
  });

const progressionQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const itemInclude = { sets: { orderBy: { setNumber: "asc" } } };
const workoutInclude = { exercises: { orderBy: { order: "asc" }, include: itemInclude } };
const templateInclude = {
  exercises: {
    orderBy: { order: "asc" },
    include: {
      ...itemInclude,
      exercise: { select: { id: true, name: true, muscleGroup: true, instructions: true, archivedAt: true } },
    },
  },
};
const serializeSet = (set) => ({ ...set, weightKg: set.weightKg === null ? null : Number(set.weightKg) });
const serializeItem = (item) => ({
  ...item,
  exercise: {
    id: item.exerciseId,
    name: item.exerciseName,
    muscleGroup: item.muscleGroup,
    instructions: item.instructions,
  },
  sets: item.sets.map(serializeSet),
});
const serializeWorkout = (workout) => ({ ...workout, exercises: workout.exercises.map(serializeItem) });
const idOf = (value) => parseOrThrow(uuidSchema, value).toLowerCase();
const visible = (userId) => ({ archivedAt: null, OR: [{ official: true }, { ownerId: userId }] });
const found = (row) => {
  if (!row) throw new HttpError(404, "Recurso não encontrado.");
  return row;
};
const conflict = (message) => {
  throw new HttpError(409, message);
};
const snapshot = (exercise) => ({
  exerciseId: exercise.id,
  exerciseName: exercise.name,
  muscleGroup: exercise.muscleGroup,
  instructions: exercise.instructions,
});

// Lock only the authenticated user's row. Every write below runs under this same lock.
// Never persist request bodies in receipts. A replay returns a conflict and requires a reload.
export function mutation(status, handler, replay = false) {
  return asyncHandler(async (req, res) => {
    const userId = req.auth.userId;
    const key = req.get("Idempotency-Key");
    if (key !== undefined) idOf(key);
    const result = await prisma.$transaction(
      async (tx) => {
        const rows = await tx.$queryRaw`SELECT id FROM users WHERE id=${userId}::uuid FOR UPDATE`;
        found(rows[0]);
        if (key) {
          const digest = createHash("sha256")
            .update(JSON.stringify([req.method, req.path, req.body]))
            .digest("hex");
          const prior = await tx.mutationReceipt.findUnique({ where: { userId_key: { userId, key } } });
          if (replay && prior?.digest === digest && prior.ack) return prior.ack;
          if (prior)
            conflict(
              prior.digest === digest ? "Operação já aplicada. Atualize os dados." : "Chave já utilizada.",
            );
          await tx.mutationReceipt.create({ data: { userId, key, digest } });
        }
        const result = await handler(tx, userId, req);
        if (replay && key)
          await tx.mutationReceipt.update({ where: { userId_key: { userId, key } }, data: { ack: result } });
        return result;
      },
      { timeout: 15000 },
    );
    if (status === 204) res.status(204).end();
    else res.status(status).json(result);
  });
}

export const filterOptions = (_req, res) => res.json(options);
export const listExercises = asyncHandler(async (req, res) =>
  res.json(await searchCatalog(prisma, req.auth.userId, req.query)),
);
export const getExercise = asyncHandler(async (req, res) => {
  const { userId } = req.auth;
  const row = found(
    await prisma.exercise.findFirst({
      where: { id: idOf(req.params.exerciseId), ...visible(userId) },
      include: withFavorite(userId),
    }),
  );
  const related =
    row.official && row.pattern
      ? await prisma.exercise.findMany({
          where: {
            official: true,
            archivedAt: null,
            id: { not: row.id },
            pattern: row.pattern,
            muscleGroup: row.muscleGroup,
            kind: row.kind,
            movement: row.movement,
          },
          select: { id: true, name: true },
          orderBy: [{ name: "asc" }, { id: "asc" }],
          take: 4,
        })
      : [];
  res.json({ ...present(row), related });
});
export const createExercise = mutation(201, async (tx, ownerId, req) => {
  const data = parseOrThrow(exerciseCreateSchema, req.body);
  return present(await tx.exercise.create({ data: { ...data, ownerId, searchTerms: terms(data.name) } }));
});
function changeExercise(remove) {
  return mutation(remove ? 204 : 200, async (tx, ownerId, req) => {
    const id = idOf(req.params.exerciseId);
    const where = { id, ownerId, official: false, archivedAt: null };
    found(await tx.exercise.findFirst({ where }));
    const data = remove ? { archivedAt: new Date() } : parseOrThrow(exerciseUpdateSchema, req.body);
    if (data.name) data.searchTerms = terms(data.name);
    if (remove) await tx.exerciseFavorite.deleteMany({ where: { userId: ownerId, exerciseId: id } });
    return present(await tx.exercise.update({ where, data, include: withFavorite(ownerId) }));
  });
}
export const updateExercise = changeExercise(false);
export const deleteExercise = changeExercise(true);
export const favorite = mutation(200, async (tx, userId, req) => {
  const exerciseId = idOf(req.params.exerciseId);
  found(await tx.exercise.findFirst({ where: { id: exerciseId, ...visible(userId) }, select: { id: true } }));
  const where = { userId, exerciseId };
  if (req.method === "PUT")
    await tx.exerciseFavorite.upsert({ where: { userId_exerciseId: where }, create: where, update: {} });
  else await tx.exerciseFavorite.deleteMany({ where });
  return { favorite: req.method === "PUT" };
});

const setFields = setCreateSchema.omit({ setNumber: true, completed: true });
const templateSchema = workoutCreateSchema.omit({ scheduledAt: true }).extend({
  weekdays: z
    .array(z.number().int().min(1).max(7))
    .max(7)
    .refine((a) => new Set(a).size === a.length)
    .optional(),
  exercises: z
    .array(
      z
        .object({
          exerciseId: uuidSchema,
          notes: z.string().max(5000).nullable().optional(),
          sets: z.array(setFields).max(100).default([]),
        })
        .strict(),
    )
    .max(100)
    .optional(),
});
const templatePatch = templateSchema
  .partial()
  .extend({ version: z.number().int().positive() })
  .refine((data) => Object.keys(data).length > 1);

async function templateFor(tx, userId, id) {
  return found(
    await tx.workoutTemplate.findFirst({
      where: { userId, id: idOf(id), archivedAt: null, planId: null },
      include: templateInclude,
    }),
  );
}
const numbered = (sets) => sets.map((set, index) => ({ ...set, setNumber: index + 1 }));
async function prescription(tx, userId, exercises) {
  const ids = [...new Set(exercises.map((item) => item.exerciseId))];
  if ((await tx.exercise.count({ where: { id: { in: ids }, ...visible(userId) } })) !== ids.length)
    throw new HttpError(404, "Exercício indisponível.");
  return exercises.map(({ exerciseId, notes, sets }, order) => ({
    exerciseId,
    notes,
    order,
    sets: { create: numbered(sets) },
  }));
}
export const listTemplates = asyncHandler(async (req, res) => {
  const { limit, offset } = parseOrThrow(pageSchema, req.query);
  const items = await prisma.workoutTemplate.findMany({
    where: { userId: req.auth.userId, archivedAt: null, planId: null },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    take: limit,
    skip: offset,
  });
  res.json({ items });
});
export const getTemplate = asyncHandler(async (req, res) =>
  res.json(await templateFor(prisma, req.auth.userId, req.params.id)),
);
export const createTemplate = mutation(201, async (tx, userId, req) => {
  const { exercises, ...data } = parseOrThrow(templateSchema, req.body);
  return tx.workoutTemplate.create({
    data: { userId, ...data, exercises: { create: await prescription(tx, userId, exercises ?? []) } },
    include: templateInclude,
  });
});
export const updateTemplate = mutation(200, async (tx, userId, req) => {
  const { version, exercises, ...data } = parseOrThrow(templatePatch, req.body);
  const template = await templateFor(tx, userId, req.params.id);
  if (template.version !== version) conflict("Versão desatualizada.");
  if (exercises) {
    const create = await prescription(tx, userId, exercises);
    await tx.templateExercise.deleteMany({ where: { templateId: template.id } });
    data.exercises = { create };
  }
  return tx.workoutTemplate.update({
    where: { id: template.id, userId },
    data: { ...data, version: { increment: 1 } },
    include: templateInclude,
  });
});
export const archiveTemplate = mutation(204, async (tx, userId, req) => {
  const { id } = await templateFor(tx, userId, req.params.id);
  return tx.workoutTemplate.update({ where: { id, userId }, data: { archivedAt: new Date() } });
});
function copyTemplate(execute) {
  return mutation(201, async (tx, userId, req) => {
    const { name } = parseOrThrow(
      z.object({ name: workoutCreateSchema.shape.name.optional() }).strict(),
      req.body ?? {},
    );
    const source = await templateFor(tx, userId, req.params.id);
    const data = { userId, name: name ?? source.name, split: source.split, notes: source.notes };
    const create = source.exercises.map(({ exercise, order, notes, sets }) => {
      if (exercise.archivedAt) conflict("Substitua o exercício arquivado antes de continuar.");
      return {
        order,
        notes,
        ...(execute ? snapshot(exercise) : { exerciseId: exercise.id }),
        sets: {
          create: sets.map(({ id, itemId, ...target }) => {
            const { setNumber, weightKg, repetitions, rir, rpe, restSeconds } = target;
            return execute ? { setNumber, weightKg, repetitions, rir, rpe, restSeconds } : target;
          }),
        },
      };
    });
    if (!execute)
      return tx.workoutTemplate.create({
        data: { ...data, weekdays: source.weekdays, exercises: { create } },
        include: templateInclude,
      });
    return serializeWorkout(
      await tx.workout.create({
        data: {
          ...data,
          templateId: source.id,
          templateVersion: source.version,
          prescription: JSON.parse(JSON.stringify(source.exercises)),
          startedAt: new Date(),
          exercises: { create },
        },
        include: workoutInclude,
      }),
    );
  });
}
export const duplicateTemplate = copyTemplate(false);
export const runTemplate = copyTemplate(true);

export const listWorkouts = asyncHandler(async (req, res) => {
  const { from, to, status, limit, offset } = parseOrThrow(workoutListQuerySchema, req.query);
  const where = {
    userId: req.auth.userId,
    ...(status !== "completed" && (from || to) && { scheduledAt: { gte: from, lte: to } }),
    ...(status === "scheduled" && { startedAt: null, finishedAt: null }),
    ...(status === "in_progress" && { startedAt: { not: null }, finishedAt: null }),
    ...(status === "completed" && { finishedAt: { not: null, gte: from, lte: to } }),
  };
  const [items, total] = await prisma.$transaction([
    prisma.workout.findMany({
      where,
      include: workoutInclude,
      take: limit,
      skip: offset,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    }),
    prisma.workout.count({ where }),
  ]);
  res.json({ items: items.map(serializeWorkout), page: { limit, offset, total } });
});
export const getWorkout = asyncHandler(async (req, res) => {
  const where = { id: idOf(req.params.workoutId), userId: req.auth.userId };
  res.json(serializeWorkout(found(await prisma.workout.findFirst({ where, include: workoutInclude }))));
});
export const createWorkout = mutation(201, async (tx, userId, req) =>
  serializeWorkout(
    await tx.workout.create({
      data: { userId, ...parseOrThrow(workoutCreateSchema, req.body) },
      include: workoutInclude,
    }),
  ),
);

function sessionWrite(status, handler) {
  return mutation(status, async (tx, userId, req) => {
    const workout = found(await tx.workout.findFirst({ where: { id: idOf(req.params.workoutId), userId } }));
    if (workout.execution) conflict("Use a sincronização da sessão.");
    if (workout.finishedAt) conflict("Esta sessão já foi encerrada.");
    return handler(tx, workout, req);
  });
}
async function changeSession(tx, { id, userId }, data) {
  return serializeWorkout(await tx.workout.update({ where: { id, userId }, data, include: workoutInclude }));
}
export const updateWorkout = sessionWrite(200, (tx, w, req) =>
  changeSession(tx, w, parseOrThrow(workoutUpdateSchema, req.body)),
);
export const deleteWorkout = sessionWrite(204, (tx, w) =>
  tx.workout.delete({ where: { id: w.id, userId: w.userId } }),
);
export const startWorkout = sessionWrite(200, (tx, w) => {
  if (w.startedAt) conflict("Treino já iniciado.");
  return changeSession(tx, w, { startedAt: new Date() });
});
export const finishWorkout = sessionWrite(200, async (tx, w) => {
  if (!w.startedAt) conflict("Inicie a sessão antes de concluir.");
  if (!(await tx.workoutSet.count({ where: { workoutExercise: { workoutId: w.id }, completed: true } })))
    conflict("Conclua pelo menos uma série.");
  return changeSession(tx, w, { finishedAt: new Date() });
});
// Park affected positions below zero before assigning final positions.
// The parent is already scoped and locked, and no intermediate value commits.
async function position(model, where, field, first, id, target) {
  const rows = await model.findMany({
    where,
    orderBy: { [field]: "asc" },
    select: { id: true, [field]: true },
  });
  const ordered = rows.filter((row) => row.id !== id);
  if (id) {
    const moving = found(rows.find((row) => row.id === id));
    if (target - first > ordered.length) conflict("Posição inválida.");
    ordered.splice(target - first, 0, moving);
  }
  const changes = ordered.map((row, i) => ({ ...row, to: i + first })).filter((row) => row[field] !== row.to);
  for (const row of changes) await model.update({ where: { id: row.id }, data: { [field]: -row.to - 1 } });
  for (const row of changes) await model.update({ where: { id: row.id }, data: { [field]: row.to } });
}

const batchSchema = z
  .object({
    exerciseIds: z
      .array(uuidSchema)
      .min(1)
      .max(30)
      .refine((ids) => new Set(ids).size === ids.length),
    expectedCount: z.number().int().min(0).max(500),
  })
  .strict();
export const addBatch = sessionWrite(201, async (tx, w, req) => {
  const { exerciseIds, expectedCount } = parseOrThrow(batchSchema, req.body);
  const where = { workoutId: w.id };
  if (
    expectedCount + exerciseIds.length > 501 ||
    (await tx.workoutExercise.count({ where })) !== expectedCount
  )
    conflict("Reabra o treino e confira os exercícios antes de continuar.");
  const rows = await tx.exercise.findMany({ where: { id: { in: exerciseIds }, ...visible(w.userId) } });
  if (rows.length !== exerciseIds.length) throw new HttpError(404, "Exercício indisponível.");
  const byId = new Map(rows.map((row) => [row.id, row]));
  await position(tx.workoutExercise, where, "order", 0);
  await tx.workoutExercise.createMany({
    data: exerciseIds.map((id, i) => ({
      ...where,
      ...snapshot(byId.get(id.toLowerCase())),
      order: expectedCount + i,
    })),
  });
  return serializeWorkout(
    await tx.workout.findUniqueOrThrow({ where: { id: w.id, userId: w.userId }, include: workoutInclude }),
  );
});

export const addExerciseToWorkout = sessionWrite(201, async (tx, w, req) => {
  const { exerciseId, notes, order } = parseOrThrow(addWorkoutExerciseSchema, req.body);
  const exercise = found(await tx.exercise.findFirst({ where: { id: exerciseId, ...visible(w.userId) } }));
  const where = { workoutId: w.id };
  const count = await tx.workoutExercise.count({ where });
  if (count >= 501 || (order !== undefined && order !== count)) conflict("Atualize a ordem dos exercícios.");
  await position(tx.workoutExercise, where, "order", 0);
  return serializeItem(
    await tx.workoutExercise.create({
      data: { ...where, ...snapshot(exercise), order: count, notes },
      include: itemInclude,
    }),
  );
});
function itemWrite(status, handler) {
  return sessionWrite(status, async (tx, w, req) => {
    const item = found(
      await tx.workoutExercise.findFirst({
        where: { id: idOf(req.params.workoutExerciseId), workoutId: w.id },
      }),
    );
    return handler(tx, w, req, item.id);
  });
}
export const updateWorkoutExercise = itemWrite(200, async (tx, w, req, id) => {
  const { order, notes } = parseOrThrow(updateWorkoutExerciseSchema, req.body);
  if (order !== undefined) await position(tx.workoutExercise, { workoutId: w.id }, "order", 0, id, order);
  return serializeItem(
    await tx.workoutExercise.update({ where: { id }, data: { notes }, include: itemInclude }),
  );
});
export const removeExerciseFromWorkout = itemWrite(204, async (tx, w, req, id) => {
  await tx.workoutExercise.delete({ where: { id } });
  await position(tx.workoutExercise, { workoutId: w.id }, "order", 0);
});
function validateCompletion(w, set) {
  if (set.completed && !w.startedAt) conflict("Inicie o treino antes de concluir séries.");
  if (set.completed && !set.repetitions) throw new HttpError(400, "Informe as repetições.");
}
export const addSet = itemWrite(201, async (tx, w, req, workoutExerciseId) => {
  const data = parseOrThrow(setCreateSchema, req.body);
  validateCompletion(w, data);
  const where = { workoutExerciseId };
  if (data.setNumber !== 1 + (await tx.workoutSet.count({ where })))
    conflict("Atualize a numeração das séries.");
  await position(tx.workoutSet, where, "setNumber", 1);
  return serializeSet(await tx.workoutSet.create({ data: { ...where, ...data } }));
});
export const updateSet = itemWrite(200, async (tx, w, req, workoutExerciseId) => {
  const id = idOf(req.params.setId);
  const existing = found(await tx.workoutSet.findFirst({ where: { id, workoutExerciseId } }));
  const data = parseOrThrow(setUpdateSchema, req.body);
  validateCompletion(w, { ...existing, ...data });
  if (data.setNumber !== undefined)
    await position(tx.workoutSet, { workoutExerciseId }, "setNumber", 1, id, data.setNumber);
  return serializeSet(await tx.workoutSet.update({ where: { id }, data }));
});
export const deleteSet = itemWrite(204, async (tx, w, req, workoutExerciseId) => {
  const id = idOf(req.params.setId);
  await tx.workoutSet.delete({ where: { id, workoutExerciseId } });
  await position(tx.workoutSet, { workoutExerciseId }, "setNumber", 1);
});

/**
 * Histórico por sessão: volume = soma(carga x reps) das séries concluídas.
 * A comparação entre as duas sessões mais recentes mostra a variação da carga máxima.
 */
export const getExerciseProgression = asyncHandler(async (req, res) => {
  const userId = req.auth.userId;
  const exerciseId = parseOrThrow(uuidSchema, req.params.exerciseId, "exerciseId inválido.");
  const query = parseOrThrow(progressionQuerySchema, req.query);
  const exercise =
    (await prisma.exercise.findFirst({ where: { id: exerciseId, ...visible(userId) } })) ??
    (await prisma.workoutExercise.findFirst({
      where: { exerciseId, workout: { userId } },
      orderBy: { createdAt: "desc" },
      select: { exerciseName: true, muscleGroup: true },
    }));
  if (!exercise) throw new HttpError(404, "Exercício não encontrado.");

  const workouts = await prisma.workout.findMany({
    where: {
      userId,
      finishedAt: { not: null },
      exercises: {
        some: {
          exerciseId,
          sets: { some: { completed: true } },
        },
      },
    },
    orderBy: [{ finishedAt: "desc" }, { startedAt: "desc" }, { createdAt: "desc" }],
    take: query.limit,
    include: {
      exercises: {
        where: { exerciseId },
        include: {
          sets: {
            where: { completed: true },
            orderBy: { setNumber: "asc" },
          },
        },
      },
    },
  });

  const sessions = workouts
    .map((workout) => {
      const sets = workout.exercises
        .flatMap((item) => item.sets)
        .map((set) => ({
          id: set.id,
          setNumber: set.setNumber,
          repetitions: set.repetitions,
          weightKg: set.weightKg === null ? null : Number(set.weightKg),
          restSeconds: set.restSeconds,
          rir: set.rir,
          rpe: set.rpe,
          seconds: set.seconds,
          meters: set.meters,
          kind: set.kind,
          addedKg: set.addedKg,
          assistanceKg: set.assistanceKg,
          bodyweight: set.bodyweight,
          notes: set.notes,
        }));
      const weightedSets = sets.filter((set) => set.weightKg !== null);
      const maxWeightKg = weightedSets.length ? Math.max(...weightedSets.map((set) => set.weightKg)) : null;
      const totalVolumeKg = sets.reduce((sum, set) => sum + (set.weightKg ?? 0) * (set.repetitions ?? 0), 0);
      const totalRepetitions = sets.reduce((sum, set) => sum + (set.repetitions ?? 0), 0);

      return {
        workoutId: workout.id,
        workoutName: workout.name,
        performedAt: workout.finishedAt ?? workout.startedAt ?? workout.createdAt,
        setCount: sets.length,
        totalRepetitions,
        maxWeightKg,
        totalVolumeKg: Number(totalVolumeKg.toFixed(2)),
        sets,
      };
    })
    .reverse();

  const previous = sessions.at(-2);
  const latest = sessions.at(-1);
  const deltaKg =
    previous?.maxWeightKg !== null && latest?.maxWeightKg !== null && previous && latest
      ? Number((latest.maxWeightKg - previous.maxWeightKg).toFixed(2))
      : null;
  const percentChange =
    previous?.maxWeightKg > 0 && latest?.maxWeightKg !== null
      ? Number((((latest.maxWeightKg - previous.maxWeightKg) / previous.maxWeightKg) * 100).toFixed(2))
      : null;

  res.json({
    exercise: {
      id: exerciseId,
      name: exercise.name ?? exercise.exerciseName,
      muscleGroup: exercise.muscleGroup,
    },
    sessions,
    progression: {
      comparedSessions: previous && latest ? 2 : sessions.length,
      previousMaxWeightKg: previous?.maxWeightKg ?? null,
      latestMaxWeightKg: latest?.maxWeightKg ?? null,
      deltaKg,
      percentChange,
    },
  });
});

export { found, conflict, visible, idOf, snapshot, serializeWorkout, workoutInclude, setFields };
