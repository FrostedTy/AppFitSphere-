import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { HttpError, parseOrThrow } from "../lib/http.js";
import { mutation, conflict, found } from "./workouts.controller.js";
import { target, validateMode } from "./plans.js";

const id = z
  .string()
  .uuid()
  .refine((s) => s === s.toLowerCase());
const ms = z.number().int().min(0).max(8640000000000000);
const notes = z.string().max(2000);
const entry = z
  .object({
    id,
    exerciseId: id,
    name: z.string().min(1).max(120),
    mode: z.string().max(80).nullable(),
    group: z.string().max(80).nullable(),
    secondary: z.array(z.string().max(80)).max(40),
    equipment: z.array(z.string().max(80)).max(40),
    instructions: z.string().max(5000).nullable(),
    notes,
    skipped: z.boolean(),
    replaces: id.optional(),
    targets: z.array(target).max(100),
    sets: z.array(z.object({ id, done: z.boolean(), data: target }).strict()).max(100),
  })
  .strict();
const source = z
  .object({ planId: id, templateId: id, version: z.number().int().positive(), name: z.string().max(120) })
  .strict();
const sync = z
  .object({
    owner: id,
    base: z.number().int().nonnegative(),
    run: z
      .object({
        id,
        name: z.string().trim().min(1).max(120),
        started: ms,
        paused: ms.nullable(),
        pausedMs: ms,
        ended: ms.nullable(),
        source: source.optional(),
        notes,
        items: z.array(entry).max(150),
        initial: z
          .array(z.object({ id, exerciseId: id, notes, targets: z.array(target).max(100) }).strict())
          .max(150),
        rest: z
          .object({
            end: ms,
            left: ms.nullable(),
            item: id,
            set: id,
            start: ms,
            held: ms,
            paused: ms.nullable(),
          })
          .strict()
          .nullable(),
      })
      .strict(),
  })
  .strict();

function requireValid(ok) {
  if (!ok) throw new HttpError(400, "Confira séries, horários e identificadores da sessão.");
}
const unique = (keys) => new Set(keys).size === keys.length;
export const syncExecution = mutation(
  200,
  async (tx, userId, req) => {
    const { owner, base, run } = parseOrThrow(sync, req.body);
    if (!req.get("Idempotency-Key")) throw new HttpError(400, "Informe a chave da operação.");
    if (owner !== userId) throw new HttpError(403, "Conta divergente.");
    const old = await tx.workout.findUnique({
      where: { id: run.id },
      select: { userId: true, execution: true, revision: true, finishedAt: true },
    });
    if (old?.userId !== userId && old) throw new HttpError(404, "Sessão indisponível.");
    if ((old?.revision ?? 0) !== base || (old && (!old.execution || old.finishedAt)))
      conflict("Sessão alterada em outro dispositivo.");
    const previous = old?.execution;
    if (
      previous &&
      (!isDeepStrictEqual(previous.initial, run.initial) ||
        !isDeepStrictEqual(previous.source, run.source) ||
        previous.started !== run.started)
    )
      conflict("Origem da sessão alterada.");
    const end = run.ended ?? Date.now() + 86400000;
    requireValid(
      run.started > 0 &&
        run.started <= end &&
        end <= Date.now() + 86400000 &&
        run.pausedMs <= end - run.started &&
        (!run.ended || (!run.paused && !run.rest)) &&
        (run.paused === null || (run.paused >= run.started && run.paused <= end)),
    );
    const all = run.items.flatMap((x) => x.sets.map((s) => s.id));
    requireValid(
      all.length <= 2000 &&
        unique(all) &&
        unique(run.items.map((x) => x.id)) &&
        unique(run.initial.map((x) => x.id)),
    );
    const map = new Map(run.items.map((x) => [x.id, x]));
    for (const x of run.initial) requireValid(map.get(x.id)?.exerciseId === x.exerciseId);
    if (run.rest) requireValid(map.get(run.rest.item)?.sets.some((s) => s.id === run.rest.set && s.done));
    const catalog = await tx.exercise.findMany({
      where: {
        id: { in: run.items.map((i) => i.exerciseId) },
        OR: [{ official: true }, { ownerId: userId }],
      },
    });
    const moves = new Map(catalog.map((x) => [x.id, x]));
    const completed = new Map();
    const replacements = new Set();
    for (const item of run.items) {
      const move = found(moves.get(item.exerciseId));
      const prior = previous?.items.find((x) => x.id === item.id);
      if (move.archivedAt && !prior) conflict("Exercício arquivado. Revise a sessão.");
      requireValid(
        item.mode === move.tracking &&
          (!prior || (prior.exerciseId === item.exerciseId && prior.replaces === item.replaces)),
      );
      if (item.replaces) {
        const from = map.get(item.replaces);
        requireValid(from?.skipped && from.exerciseId !== item.exerciseId && !replacements.has(from.id));
        replacements.add(from.id);
        let node = item;
        const seen = new Set();
        while (node?.replaces) {
          requireValid(!seen.has(node.id));
          seen.add(node.id);
          node = map.get(node.replaces);
        }
      }
      for (const t of item.targets) validateMode(t, item.mode);
      for (const row of item.sets) {
        const d = row.data;
        validateMode(d, item.mode);
        if (!row.done) continue;
        requireValid(d.maxReps == null);
        requireValid(
          item.mode === "Tempo"
            ? d.seconds
            : item.mode === "Distância"
              ? d.meters
              : item.mode
                ? d.repetitions
                : d.repetitions || d.seconds || d.meters,
        );
        if (item.mode === "Carga e repetições") requireValid(d.weightKg != null);
        if (item.mode === "Carga adicional e repetições") requireValid(d.addedKg != null);
        if (item.mode === "Assistência e repetições") requireValid(d.assistanceKg != null);
        completed.set(row.id, item.id);
      }
    }
    for (const x of run.initial) for (const t of x.targets) validateMode(t, map.get(x.id).mode);
    for (const x of previous?.items ?? []) {
      requireValid(map.has(x.id));
      for (const s of x.sets) if (s.done) requireValid(map.get(x.id).sets.some((k) => k.id === s.id));
    }
    if (run.ended && !completed.size)
      requireValid(req.body.run.items.length === 0 || run.items.every((x) => x.skipped));
    if (run.source && !old) {
      const w = found(
        await tx.workoutTemplate.findFirst({
          where: { userId, id: run.source.templateId, planId: run.source.planId },
          select: { id: true },
        }),
      );
      requireValid(!!w);
    }
    const data = {
      name: run.name,
      notes: run.notes,
      startedAt: new Date(run.started),
      finishedAt: run.ended ? new Date(run.ended) : null,
      execution: run,
      revision: base + 1,
    };
    if (old) await tx.workout.update({ where: { id: run.id, userId, revision: base }, data });
    else
      await tx.workout.create({
        data: {
          id: run.id,
          userId,
          ...data,
          templateId: run.source?.templateId,
          templateVersion: run.source?.version,
          prescription: { initial: run.initial, source: run.source ?? null },
        },
      });
    // Only the final transaction projects actuals into progression. Open sessions live in the versioned snapshot.
    if (run.ended && run.items.length) {
      await tx.workoutExercise.createMany({
        data: run.items.map((x, order) => ({
          id: x.id,
          workoutId: run.id,
          order,
          exerciseId: x.exerciseId,
          exerciseName: x.name,
          muscleGroup: x.group,
          instructions: x.instructions,
          notes: x.notes,
        })),
      });
      const sets = run.items.flatMap((x) =>
        x.sets.map((s, j) => {
          const { maxReps, ...metrics } = s.data;
          return { ...metrics, id: s.id, completed: s.done, setNumber: j + 1, workoutExerciseId: x.id };
        }),
      );
      if (sets.length) await tx.workoutSet.createMany({ data: sets });
    }
    return { id: run.id, revision: base + 1 };
  },
  true,
);
