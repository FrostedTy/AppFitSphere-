import type { Exercise, Local, Run } from "./execution";
import type { Training } from "./local";
import { shiftPlan, weekRule, type Week } from "./week.ts";
import { fields, numbers, retryKeys, type Metric, type Plan, type Target } from "./plans.ts";

export type Values = Partial<Record<Metric, number | null>>;
export type Choice = { kind: "save" | "keep" | "lower" | "up"; set: Values };
export type Suggested = {
  exerciseId: string;
  // Workouts behind the suggestion, newest first.
  basedOn: { workoutId: string; at: string }[];
  action: "none" | "keep" | "save" | "choose" | "up";
  reason: string;
  text: string;
  options: Choice[];
  // Only for exercises with a load. null means the app does not know the next weight.
  step?: number | null;
  planned?: Values;
  saved?: { id: string; before: Values; after: Values };
};
export type Ready = {
  status: "ready";
  version: number;
  notice: string;
  planId: string;
  planVersion: number;
  workouts: { workoutId: string; exercises: Suggested[] }[];
  week?: Week;
};
export type Answer = Ready | { status: "unavailable" };
type Ack = { id: string; planVersion: number };
type Place = { planId: string; workoutId: string; row: Suggested };

const keysOf = (v: Values) => Object.keys(v) as Metric[];
export const sameValues = (a: Values, b: Values) =>
  [...new Set([...keysOf(a), ...keysOf(b)])].every((k) => (a[k] ?? null) === (b[k] ?? null));
const number = (n: number) => String(n).replace(".", ",");
export function valuesText(v: Values) {
  if (v.seconds != null) return v.seconds + " segundos";
  if (v.repetitions != null)
    return v.repetitions + (v.maxReps != null ? " a " + v.maxReps : "") + " repetições";
  if (v.weightKg != null) return number(v.weightKg) + " kg";
  if (v.addedKg != null) return number(v.addedKg) + " kg adicionais";
  if (v.assistanceKg != null) return number(v.assistanceKg) + " kg de ajuda";
  return "sem carga";
}
export const typed = (v: Values) =>
  Object.fromEntries(keysOf(v).map((k) => [k, v[k] == null ? "" : number(v[k]!)])) as Partial<Record<Metric, string>>;
/** Typed text back to numbers, with the limits of the plan editor and no value left out. */
export function parseValues(text: Partial<Record<Metric, string>>, mode?: string | null): Values {
  const data = numbers({ kind: "work", ...text } as Target, mode);
  return Object.fromEntries(
    (Object.keys(text) as Metric[]).map((k) => {
      if (data[k] == null) throw Error("Informe: " + fields[k][0] + ".");
      return [k, data[k]];
    }),
  );
}
export function rowFor(answer: Answer | null, run: Run, item: Exercise): Place | null {
  if (answer?.status !== "ready" || !run.source || item.replaces || item.skipped) return null;
  if (answer.planId !== run.source.planId) return null;
  if (run.items.filter((x) => x.exerciseId === item.exerciseId).length > 1) return null;
  const block = answer.workouts.find((w) => w.workoutId === run.source!.templateId);
  const row = block?.exercises.find((e) => e.exerciseId === item.exerciseId);
  return row ? { planId: answer.planId, workoutId: block!.workoutId, row } : null;
}
/** This device holds a newer workout of the exercise, so the server answered without seeing it. */
export const outdated = ({ workoutId, row }: Pick<Place, "workoutId" | "row">, locals: Local[]) =>
  locals.some(
    ({ run }) =>
      run.ended !== null &&
      run.source?.templateId === workoutId &&
      run.ended > (row.basedOn[0] ? Date.parse(row.basedOn[0].at) : 0) &&
      run.items.some(
        (i) => i.exerciseId === row.exerciseId && i.sets.some((s) => s.done && (s.data.kind ?? "work") === "work"),
      ),
  );
/** What can change after a finished workout. Only its latest workout of each exercise counts. */
export function afterWorkout(answer: Answer | null, run: Run, locals: Local[]) {
  const all = run.items.flatMap((item) => {
    const place = rowFor(answer, run, item);
    return place ? [{ ...place, item }] : [];
  });
  const waiting = all.some((x) => outdated(x, locals));
  const rows = all.filter(
    (x) => x.row.basedOn[0]?.workoutId === run.id && !outdated(x, locals) && (x.row.options.length || x.row.saved),
  );
  return { waiting, rows, known: answer?.status === "ready" && all.length > 0 };
}

// Work sets still to be done. Finished sets keep the target they had.
const pending = (item: Exercise) =>
  item.targets.flatMap((t, j) => (t.kind === "work" && !item.sets[j]?.done ? [j] : []));
export function applyToday(run: Run, id: string, values: Values): Run {
  return setTargets(run, id, () => values);
}
function setTargets(run: Run, id: string, values: (j: number) => Values): Run {
  return {
    ...run,
    items: run.items.map((item) => {
      if (item.id !== id) return item;
      const open = new Set(pending(item));
      return {
        ...item,
        targets: item.targets.map((t, j) => {
          if (!open.has(j)) return t;
          const next = { ...t };
          for (const [k, v] of Object.entries(values(j)) as [Metric, number | null][])
            if (v == null) delete next[k];
            else next[k] = v;
          return next;
        }),
      };
    }),
  };
}
const original = (run: Run, id: string, keys: Metric[], j: number): Values => {
  const target = run.initial.find((x) => x.id === id)?.targets[j];
  return Object.fromEntries(keys.map((k) => [k, target?.[k] ?? null]));
};
export const backToPlan = (run: Run, id: string, keys: Metric[]) =>
  setTargets(run, id, (j) => original(run, id, keys, j));
/** How today's remaining sets compare with the plan the workout started from. */
export function todayState(run: Run, item: Exercise, keys: Metric[]) {
  const open = pending(item);
  const now = open.map((j) => Object.fromEntries(keys.map((k) => [k, item.targets[j][k] ?? null])) as Values);
  return {
    open: open.length,
    // null when the sets differ from each other.
    values: now.length && now.every((v) => sameValues(v, now[0])) ? now[0] : null,
    changed: now.some((v, i) => !sameValues(v, original(run, item.id, keys, open[i]))),
  };
}
/** The same change the server made, on the copy kept in this device. */
export function patchPlan(plan: Plan, from: number, to: number, place: Omit<Place, "planId">, values: Values): Plan {
  if (plan.version !== from) return plan;
  return {
    ...plan,
    version: to,
    workouts: plan.workouts.map((w) =>
      w.id !== place.workoutId
        ? w
        : {
            ...w,
            exercises: w.exercises.map((e) =>
              e.exercise.id !== place.row.exerciseId
                ? e
                : {
                    ...e,
                    sets: e.sets.map((t) => (t.kind === "work" ? ({ ...t, ...values } as unknown as Target) : t)),
                  },
            ),
          },
    ),
  };
}

type Remote = {
  load: (planId: string) => Promise<Answer>;
  send: (path: string, body: unknown, key: string, method: "POST" | "PUT") => Promise<Ack>;
};
export function loadStore(
  store: Pick<Training, "read" | "write">,
  remote: Remote,
  uuid: () => string,
  planSaved: (planId: string, patch: (plan: Plan) => Plan) => void,
) {
  const turns = new Map<string, number>();
  // A lost reply is sent again with the same key, so the plan changes only once.
  const retry = retryKeys(uuid);
  const read = (planId: string) => store.read<Answer>("loads:" + planId);
  function write(planId: string, answer: Answer) {
    turns.set(planId, (turns.get(planId) ?? 0) + 1);
    store.write("loads:" + planId, answer);
  }
  async function refresh(planId: string) {
    const turn = (turns.get(planId) ?? 0) + 1;
    turns.set(planId, turn);
    const answer = await remote.load(planId).catch((e) => {
      // An older server or a deleted plan: nothing to suggest.
      if ((e as { status?: number }).status === 404) return { status: "unavailable" } as const;
      throw e;
    });
    if (turns.get(planId) === turn) store.write("loads:" + planId, answer);
  }
  async function send(planId: string, path: string, body: unknown, method: "POST" | "PUT" = "POST") {
    try {
      return await retry(path, body, (key) => remote.send(path, body, key, method));
    } catch (e) {
      if ((e as { status?: number }).status === 409) await refresh(planId).catch(() => {});
      throw e;
    }
  }
  const versionOf = (planId: string) => {
    const answer = read(planId);
    if (answer?.status !== "ready") throw Error("Atualize as sugestões com internet e tente de novo.");
    return answer.planVersion;
  };
  // The change is already on the server. Failing to read again must not look like a failure.
  async function settle(place: Place, from: number, to: number, values: Values, change: (row: Suggested) => Suggested) {
    const { planId, workoutId, row } = place;
    planSaved(planId, (plan) => patchPlan(plan, from, to, place, values));
    const answer = read(planId);
    if (answer?.status === "ready")
      write(planId, {
        ...answer,
        planVersion: to,
        workouts: answer.workouts.map((w) =>
          w.workoutId !== workoutId
            ? w
            : { ...w, exercises: w.exercises.map((e) => (e.exerciseId === row.exerciseId ? change(e) : e)) },
        ),
      });
    await refresh(planId).catch(() => {});
  }
  async function settleDay(planId: string, from: number, to: number, patch: (plan: Plan) => Plan, moved?: Week["moved"]) {
    planSaved(planId, (plan) => (plan.version === from ? { ...patch(plan), version: to } : plan));
    const answer = read(planId);
    if (answer?.status === "ready" && answer.week)
      write(planId, {
        ...answer,
        planVersion: to,
        week: { ...answer.week, since: new Date().toISOString(), moved },
      });
    await refresh(planId).catch(() => {});
  }
  const mark = ({ workoutId, row }: Omit<Place, "planId">) => workoutId + "|" + row.exerciseId;
  const refusals = () => store.read<Record<string, string>>("loads-refused") ?? {};
  return {
    read,
    refresh,
    async save(place: Place, kind: Choice["kind"], values: Values) {
      const { planId, workoutId, row } = place;
      const version = versionOf(planId);
      const ack = await send(planId, "/" + planId + "/progression", {
        version,
        workoutId,
        exerciseId: row.exerciseId,
        basedOn: row.basedOn[0].workoutId,
        kind,
        set: values,
      });
      await settle(place, version, ack.planVersion, values, (e) => ({
        ...e,
        action: "none",
        reason: "saved",
        text: "Meta nova salva. A próxima sugestão vem depois do próximo treino.",
        options: [],
        planned: undefined,
        saved: { id: ack.id, before: row.planned ?? {}, after: values },
      }));
    },
    async undo(place: Place) {
      const { planId, row } = place;
      const version = versionOf(planId);
      const ack = await send(planId, "/" + planId + "/progression/undo", { version, adjustmentId: row.saved!.id });
      await settle(place, version, ack.planVersion, row.saved!.before, (e) => ({
        ...e,
        saved: undefined,
        text: "A ficha voltou ao valor anterior.",
      }));
    },
    async moveDay(planId: string, workoutId: string, from: number, to: number) {
      const version = versionOf(planId);
      const ack = await send(planId, "/" + planId + "/days", { version, workoutId, from, to, rule: weekRule });
      await settleDay(planId, version, ack.planVersion, (p) => shiftPlan(p, workoutId, from, to), {
        id: ack.id,
        workoutId,
        from,
        to,
      });
    },
    async undoDay(planId: string, { id, workoutId, from, to }: NonNullable<Week["moved"]>) {
      const version = versionOf(planId);
      const ack = await send(planId, "/" + planId + "/days/undo", { version, changeId: id });
      await settleDay(planId, version, ack.planVersion, (p) => shiftPlan(p, workoutId, to, from));
    },
    async step(planId: string, exerciseId: string, step: number | null) {
      await send(planId, "/progression/step", { exerciseId, step }, "PUT");
      await refresh(planId);
    },
    // Kept in this device until the person does the exercise again.
    refuse(place: Omit<Place, "planId">) {
      store.write("loads-refused", { ...refusals(), [mark(place)]: place.row.basedOn[0].workoutId });
    },
    refused: (place: Omit<Place, "planId">) =>
      !!place.row.basedOn[0] && refusals()[mark(place)] === place.row.basedOn[0].workoutId,
  };
}
