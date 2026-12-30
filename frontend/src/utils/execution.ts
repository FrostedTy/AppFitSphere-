import { external } from "./external-volume.ts";
import { countLabel } from "./launch.ts";
import type { Metric, Target, Move, Plan, Block, numbers } from "./plans";
export type Data = Partial<Record<Metric, number>> & {
  kind: Target["kind"];
  notes?: string;
  bodyweight?: boolean;
};
export type Row = { id: string; data: Data; done: boolean };
export type Exercise = {
  id: string;
  exerciseId: string;
  name: string;
  group: string | null;
  secondary: string[];
  equipment: string[];
  mode: string | null;
  instructions: string | null;
  notes: string;
  sets: Row[];
  targets: Data[];
  skipped: boolean;
  replaces?: string;
};
export type Rest = {
  start: number;
  end: number;
  paused: number | null;
  left: number | null;
  held: number;
  item: string;
  set: string;
};
export type Run = {
  id: string;
  name: string;
  started: number;
  ended: number | null;
  paused: number | null;
  pausedMs: number;
  notes: string;
  rest: Rest | null;
  items: Exercise[];
  initial: Pick<Exercise, "id" | "exerciseId" | "notes" | "targets">[];
  source?: { planId: string; templateId: string; version: number; name: string };
};
export type Packet = { run: Run; key: string };
export type Local = { run: Run; revision: number; pending: Packet[]; conflict?: string };
export type Cache = { plans: Plan[]; moves: Move[]; at: number };
export function exercise(x: Move & { instructions?: string | null }, id: string): Exercise {
  if (x.archivedAt) throw Error("Exercício arquivado. Atualize a ficha.");
  return {
    id,
    exerciseId: x.id,
    name: x.name,
    group: x.muscleGroup,
    secondary: x.secondary,
    equipment: x.equipment,
    mode: x.tracking ?? null,
    instructions: x.instructions ?? null,
    notes: "",
    sets: [],
    targets: [],
    skipped: false,
  };
}
export function begin(
  id: string,
  name: string,
  items: Exercise[],
  started: number,
  source?: Run["source"],
  notes = "",
): Run {
  return {
    id,
    name,
    started,
    source,
    paused: null,
    pausedMs: 0,
    ended: null,
    rest: null,
    notes,
    items,
    initial: items.map(({ id, exerciseId, notes, targets }) => ({ id, exerciseId, notes, targets })),
  };
}
export function startPlan(plan: Plan, w: Block, uuid: () => string, normalize: typeof numbers) {
  return begin(
    uuid(),
    w.name,
    w.exercises.map((i) => ({
      ...exercise(i.exercise, uuid()),
      notes: i.notes ?? "",
      targets: i.sets.map((t) => normalize(t, i.exercise.tracking)),
    })),
    Date.now(),
    { planId: plan.id!, templateId: w.id!, version: plan.version!, name: plan.name },
    w.notes ?? "",
  );
}
export function swap(run: Run, index: number, replacement: Exercise) {
  const before = run.items[index];
  if (before.skipped || before.exerciseId === replacement.exerciseId)
    throw Error("Escolha um exercício diferente.");
  const items = run.items.slice();
  items.splice(
    index,
    1,
    { ...before, skipped: true },
    { ...replacement, replaces: before.id, targets: [], sets: [] },
  );
  return { ...run, items };
}
export function elapsed(r: Run, now: number) {
  const total = Math.max(0, (r.ended ?? now) - r.started);
  return {
    total,
    active: Math.max(0, total - r.pausedMs - (r.paused == null ? 0 : Math.max(0, now - r.paused))),
  };
}
export function pause(r: Run, now: number): Run {
  return r.paused == null
    ? { ...r, paused: now }
    : { ...r, paused: null, pausedMs: r.pausedMs + Math.max(0, now - r.paused) };
}
export const left = (r: Rest, now: number) => Math.max(0, r.left ?? r.end - now);
export const hold = (r: Rest, now: number): Rest =>
  r.paused === null
    ? { ...r, paused: now, left: left(r, now) }
    : { ...r, end: now + left(r, now), left: null, held: r.held + Math.max(0, now - r.paused), paused: null };
export function adjust(r: Rest, amount: number, now: number): Rest {
  const next = Math.max(0, Math.min(86400000, left(r, now) + amount));
  return r.paused === null ? { ...r, end: now + next } : { ...r, left: next };
}
export function stopRest(r: Run, now: number): Run {
  const timer = r.rest;
  if (!timer) return r;
  const restSeconds = Math.min(
    86400,
    Math.max(0, Math.round((Math.min(timer.paused ?? now, timer.end) - timer.start - timer.held) / 1000)),
  );
  return {
    ...r,
    rest: null,
    items: r.items.map((i) =>
      i.id !== timer.item
        ? i
        : {
            ...i,
            sets: i.sets.map((s) =>
              s.id === timer.set && s.data.restSeconds == null
                ? { ...s, data: { ...s.data, restSeconds } }
                : s,
            ),
          },
    ),
  };
}
export function complete(data: Data, mode: string | null) {
  if (data.maxReps != null) return false;
  if (!mode) return !!(data.seconds || data.meters || data.repetitions);
  if (mode === "Tempo") return !!data.seconds;
  if (mode === "Distância") return !!data.meters;
  if (!data.repetitions) return false;
  if (mode === "Carga e repetições") return data.weightKg != null;
  if (mode === "Carga adicional e repetições") return data.addedKg != null;
  if (mode === "Assistência e repetições") return data.assistanceKg != null;
  return true;
}
export function totals(r: Run) {
  let exercises = 0,
    count = 0,
    missing = 0,
    untouched = 0,
    reps = 0,
    volume: number | null = null,
    workVolume: number | null = null,
    warmupVolume: number | null = null,
    swaps = 0;
  const replaced = new Set(r.items.map((item) => item.replaces));
  for (const item of r.items) {
    const done = item.sets.filter((s) => s.done);
    if (done.length) exercises++;
    // A replaced exercise is represented by its substitute.
    else if (!replaced.has(item.id)) untouched++;
    if (item.replaces) swaps++;
    count += done.length;
    missing += Math.max(item.targets.length, item.sets.length) - done.length;
    for (const { data } of done) {
      reps += data.repetitions ?? 0;
      if (external(item, data)) {
        const load = Math.round(data.weightKg! * 100) * data.repetitions! / 100;
        volume = (volume ?? 0) + load;
        if (data.kind === "warmup") warmupVolume = (warmupVolume ?? 0) + load;
        if (data.kind === "work") workVolume = (workVolume ?? 0) + load;
      }
    }
  }
  return { exercises, count, missing, untouched, reps, volume, workVolume, warmupVolume, swaps };
}
// Plans may list exercises without prescribed sets, so a set count alone can hide unfinished work.
export function remainingLabel(
  { missing, untouched }: { missing: number; untouched: number },
  ended: boolean,
) {
  const names: string[] = [];
  if (missing || !untouched) names.push(countLabel(missing, "série"));
  if (untouched) names.push(countLabel(untouched, "exercício"));
  const plural = missing + untouched === 1 ? "" : "s";
  return names.join(" e ") + (ended ? " não realizad" + (untouched ? "o" : "a") : " restante") + plural;
}
export const inputKey = (run: Run, item: Exercise) => "input:" + run.id + ":" + item.id;
// Positions of exercises holding typed set values that were never saved. Blank forms do not count.
export function unsavedInputs(run: Run, read: (key: string) => unknown) {
  return run.items.flatMap((item, index) => {
    const draft = read(inputKey(run, item)) as { planned: boolean; value: Target } | null;
    if (!draft || draft.planned) return [];
    const { kind: _kind, bodyweight: _bodyweight, ...typed } = draft.value;
    return Object.values(typed).some((v) => String(v ?? "").trim()) ? [index] : [];
  });
}
export function clock(start: number, mono: number) {
  let last = start;
  return (wall: number, tick: number) => {
    // Android suspends the monotonic clock while the device sleeps, so a wall clock
    // ahead of it is normal elapsed time. Only a wall clock moved back is untrusted.
    const projected = last + Math.max(0, tick - mono);
    mono = tick;
    const drift = projected - wall > 60000;
    last = Math.max(last, drift ? projected : wall);
    return { now: last, drift };
  };
}
export const formatTime = (ms: number) =>
  [Math.floor(ms / 3600000), Math.floor(ms / 60000) % 60, Math.floor(ms / 1000) % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");


export function restDeadline(run: Run | undefined, alerts: boolean, now = Date.now()) {
  if (!alerts || !run || run.ended !== null || run.rest?.paused !== null) return undefined;
  return run.rest.end > now ? run.rest.end : undefined;
}
