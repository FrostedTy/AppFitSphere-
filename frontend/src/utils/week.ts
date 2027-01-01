import { day, monday, shift } from "./analysis.ts";
import type { Local } from "./execution";
import type { Training } from "./local";
import type { Block, Plan } from "./plans";
import type { Answer } from "./progression";

export const weekRule = 1;
// Whole weeks looked at before suggesting another day, and how many of them without training on it.
const span = 4,
  enough = 3;
export type Week = {
  // When the server read the workouts.
  asOf: string;
  // Since when the plan has these days.
  since: string;
  done: { id: string; workoutId: string | null; at: string }[];
  moved?: { id: string; workoutId: string; from: number; to: number };
};
type Done = { workoutId: string | null; day: string };
export type Free = { day: number; repeats: string[] };
export type Missed = {
  key: string;
  block: Block;
  day: number;
  // Best first. Today is included when nothing is planned for it.
  free: Free[];
};
export type Habit = { key: string; block: Block; from: number; count: number; usual?: number; free: Free[] };
export type Choices = {
  // Choices about missed workouts are valid only for this plan in this week.
  planId?: string;
  week?: string;
  rows: Record<string, number | "skip">;
  kept: Record<string, string>;
  closed?: string;
};
const names = ["segunda", "terça", "quarta", "quinta", "sexta", "sábado", "domingo"];
export const dayName = (d: number) => names[d - 1];
export const onDay = (d: number) => (d > 5 ? "no " : "na ") + dayName(d);

/** Finished workouts with something done, from the server and from this device, each one once. */
function trained(plan: Plan, week: Week, locals: Local[]): Done[] {
  const rows = new Map<string, Done>(
    week.done.map((x) => [x.id, { workoutId: x.workoutId, day: day(new Date(x.at)) }]),
  );
  for (const { run } of locals)
    if (run.ended && run.items.some((i) => i.sets.some((x) => x.done)))
      rows.set(run.id, {
        workoutId: run.source?.planId === plan.id ? run.source!.templateId : null,
        day: day(new Date(run.started)),
      });
  return [...rows.values()];
}
/** Planned days without the workout in a week. Done on another day, it covers the earliest one. */
function missing(block: Block, done: Done[], start: string) {
  const mine = done.filter((x) => x.workoutId === block.id && x.day >= start && x.day < shift(start, 7));
  const open = [...block.weekdays].sort().filter((d) => !mine.some((x) => x.day === shift(start, d - 1)));
  return open.slice(mine.length - (block.weekdays.length - open.length));
}
const groups = (block?: Block) => (block?.exercises ?? []).flatMap((x) => x.exercise.muscleGroup ?? []);
const shared = (block: Block, others: (Block | undefined)[]) => [
  ...new Set(groups(block).filter((g) => others.some((x) => groups(x).includes(g)))),
];
const rank = (plan: Plan, rows: Free[], extra: (d: number) => number = () => 0) => {
  const cost = (x: Free) => [-extra(x.day), x.repeats.length ? 1 : 0, plan.available.includes(x.day) ? 0 : 1, x.day];
  return rows.sort((a, b) => {
    const [x, y] = [cost(a), cost(b)];
    const i = x.findIndex((n, j) => n !== y[j]);
    return i < 0 ? 0 : x[i] - y[i];
  });
};
const planned = (plan: Plan, d: number) => plan.workouts.find((w) => w.weekdays.includes(d));
const keyOf = (block: Block, d: number) => block.id + "|" + d;

/** Everything the home screen shows about the week. Runs on the device and never changes the plan. */
export function weekState(plan: Plan, answer: Answer | null, locals: Local[], choices: Choices, now: Date) {
  // Days and dates must belong to the same version of the plan.
  if (answer?.status !== "ready" || !answer.week || answer.planId !== plan.id || answer.planVersion !== plan.version)
    return null;
  const { week } = answer,
    today = day(now),
    start = monday(today),
    weekday = now.getDay() || 7,
    since = day(new Date(week.since)),
    done = trained(plan, week, locals);
  const chosen = choices.planId === plan.id && choices.week === start ? choices.rows : {};
  const rows = plan.workouts
    .filter((w) => w.id && w.exercises.length)
    .flatMap((block) => missing(block, done, start).map((d) => ({ key: keyOf(block, d), block, day: d })))
    // A day already chosen stays, even when the days of another workout change afterwards.
    .filter(
      (x) =>
        x.day < weekday && (shift(start, x.day - 1) > since || x.key in chosen) && chosen[x.key] !== "skip",
    )
    .sort((a, b) => a.day - b.day);
  // A chosen day that passed without the workout asks again, only until the week ends.
  const fitted = rows.flatMap((x) => {
    const to = chosen[x.key];
    return typeof to === "number" && to >= weekday ? [{ ...x, to }] : [];
  });
  const taken = (d: number) => fitted.find((x) => x.to === d)?.block;
  // What is beside a day: what was done until today, what is planned from today on.
  function beside(d: number) {
    const date = shift(start, d - 1);
    const past = done.filter((x) => x.day === date).map((x) => plan.workouts.find((w) => w.id === x.workoutId));
    return d < weekday ? past : [...past, planned(plan, ((d - 1) % 7) + 1), taken(d)];
  }
  function free(block: Block) {
    const list: Free[] = [];
    for (let d = weekday; d <= 7; d++) {
      if (planned(plan, d) || taken(d) || done.some((x) => x.day === shift(start, d - 1))) continue;
      list.push({ day: d, repeats: shared(block, [...beside(d - 1), ...beside(d + 1)]) });
    }
    return rank(plan, list);
  }
  const missed: Missed[] = rows
    .filter((x) => !fitted.some((y) => y.key === x.key))
    .map((x) => ({ ...x, free: free(x.block) }));
  return {
    weekday,
    planId: plan.id!,
    start,
    missed,
    fitted,
    // Another phone may have sent a workout after this reading.
    stale: rows.some((x) => shift(start, x.day - 1) >= day(new Date(week.asOf))),
    plannedToday: planned(plan, weekday)?.name,
    trainedToday: done.some((x) => x.day === today),
    habit: missed.length ? null : habit(plan, week, done, choices, start, since),
    moved: week.moved && week.moved.id !== choices.closed ? week.moved : undefined,
  };
}
export type WeekState = NonNullable<ReturnType<typeof weekState>>;

function habit(plan: Plan, week: Week, done: Done[], choices: Choices, start: string, since: string): Habit | null {
  const weeks = Array.from({ length: span }, (_, i) => shift(start, -7 * (i + 1)));
  if (weeks[span - 1] <= since || day(new Date(week.asOf)) < start) return null;
  const on = (date: string) => done.filter((x) => x.day === date);
  // A week without any workout is a break, and says nothing about one day.
  const active = weeks.filter((w) => done.some((x) => x.day >= w && x.day < shift(w, 7)));
  const list = plan.workouts.flatMap((block) =>
    !block.id || !block.exercises.length
      ? []
      : block.weekdays.flatMap((from) => {
          const count = active.filter((w) => !on(shift(w, from - 1)).length).length,
            kept = choices.kept[keyOf(block, from)];
          return count < enough || (kept && shift(kept, 7 * span) > start) ? [] : [{ block, from, count }];
        }),
  );
  const pick = list.sort((a, b) => b.count - a.count || a.from - b.from)[0];
  if (!pick) return null;
  const { block, from } = pick;
  const times = (d: number) => weeks.filter((w) => on(shift(w, d - 1)).some((x) => x.workoutId === block.id)).length;
  const rest = { ...plan, workouts: plan.workouts.map((w) => (w === block ? without(w, from) : w)) };
  const free = [1, 2, 3, 4, 5, 6, 7]
    .filter((d) => !planned(plan, d))
    .map((d) => ({ day: d, repeats: shared(block, [d === 1 ? 7 : d - 1, d === 7 ? 1 : d + 1].map((x) => planned(rest, x))) }));
  if (!free.length) return null;
  // The day the person already uses for it comes first.
  rank(plan, free, (d) => (times(d) > 1 ? times(d) : 0));
  return {
    key: keyOf(block, from),
    block,
    from,
    count: pick.count,
    ...(times(free[0].day) > 1 && { usual: free[0].day }),
    free,
  };
}
const without = (w: Block, d: number): Block => ({ ...w, weekdays: w.weekdays.filter((x) => x !== d) });

/** The change the server made, on the copy kept in this device. */
export const shiftPlan = (plan: Plan, workoutId: string, from: number, to: number): Plan => ({
  ...plan,
  available: [...new Set([...plan.available, to])].sort(),
  workouts: plan.workouts.map((w) =>
    w.id === workoutId ? { ...w, weekdays: [...without(w, from).weekdays, to].sort() } : w,
  ),
});

export function weekStore(store: Pick<Training, "read" | "write">) {
  const read = () => store.read<Choices>("week") ?? { rows: {}, kept: {} };
  return {
    read,
    /** null asks again. Choices of earlier weeks are dropped: nothing accumulates. */
    choose(planId: string, week: string, values: Record<string, number | "skip" | null>) {
      const now = read();
      const rows = { ...(now.planId === planId && now.week === week ? now.rows : {}) };
      for (const [k, v] of Object.entries(values))
        if (v === null) delete rows[k];
        else rows[k] = v;
      store.write("week", { ...now, planId, week, rows });
    },
    keep(key: string, week: string) {
      const now = read();
      store.write("week", { ...now, kept: { ...now.kept, [key]: week } });
    },
    close(id: string) {
      store.write("week", { ...read(), closed: id });
    },
  };
}
