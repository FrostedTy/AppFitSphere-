import { fields, type Metric, type Plan, type Target } from "./plans.ts";
import { goals, type Profile } from "./profile.ts";

type SetData = { kind: Target["kind"]; bodyweight?: boolean } & Partial<Record<Metric, number>>;
export type Choice = {
  exerciseId: string;
  name: string;
  muscleGroup: string | null;
  secondary: string[];
  equipment: string[];
  tracking: string;
  seconds: number;
  why: string[];
  set: SetData;
};
export type Ready = {
  status: "ready";
  version: number;
  notice: string;
  // Seconds added once to each workout.
  warmup: number;
  warnings: { code: string; text: string }[];
  reasons: string[];
  weekly: { group: string; sets: number; lowest: number; intended: number }[];
  draft: {
    name: string;
    description: string;
    goal: string;
    notes: string;
    split: string;
    available: number[];
    workouts: {
      name: string;
      weekdays: number[];
      exercises: { exerciseId: string; sets: SetData[] }[];
    }[];
  };
  explain: { minutes: number; exercises: (Omit<Choice, "set"> & { options: Choice[] })[] }[];
};
export type Answer =
  | Ready
  | { status: "unavailable" }
  | { status: "incomplete"; missing: string[] }
  | { status: "empty"; warnings: { code: string; text: string }[] };

const questions: Record<string, string> = {
  goal: "objetivo principal",
  experience: "experiência com treino",
  days: "dias disponíveis",
  minutes: "tempo por treino",
  equipment: "equipamentos disponíveis",
};
export const missingText = (keys: string[]) =>
  "Falta informar: " +
  keys
    .map((k) => questions[k] ?? k)
    .join(", ")
    .replace(/, ([^,]*)$/, " e $1") +
  ".";

// Swaps are kept by position. The suggestion itself never changes.
export type Swaps = Record<string, string>;
const at = (w: number, e: number) => w + "-" + e;
const original = (x: Ready, w: number, e: number): Choice => {
  const { options: _options, ...item } = x.explain[w].exercises[e];
  return { ...item, set: x.draft.workouts[w].exercises[e].sets[0] };
};
export function chosen(x: Ready, swaps: Swaps, w: number, e: number): Choice {
  return x.explain[w].exercises[e].options.find((o) => o.exerciseId === swaps[at(w, e)]) ?? original(x, w, e);
}
/** What can take this place now, including the first suggestion, without repeating an exercise in the day. */
export function optionsFor(x: Ready, swaps: Swaps, w: number, e: number): Choice[] {
  const used = x.explain[w].exercises.map((_, i) => chosen(x, swaps, w, i).exerciseId);
  return [original(x, w, e), ...x.explain[w].exercises[e].options].filter((o) => !used.includes(o.exerciseId));
}
export function swapTo(x: Ready, swaps: Swaps, w: number, e: number, id: string): Swaps {
  const { [at(w, e)]: _before, ...rest } = swaps;
  return id === x.explain[w].exercises[e].exerciseId ? rest : { ...rest, [at(w, e)]: id };
}
export const minutesOf = (x: Ready, swaps: Swaps, w: number) =>
  Math.ceil(
    (x.warmup + x.explain[w].exercises.reduce((total, _, e) => total + chosen(x, swaps, w, e).seconds, 0)) / 60,
  );
export function setText(count: number, set: SetData) {
  const amount = set.seconds ? set.seconds + " s" : set.repetitions + " a " + set.maxReps + " repetições";
  return count + " × " + amount + " · descanso de " + set.restSeconds + " s";
}
// The editor keeps typed numbers as text.
const target = ({ kind, bodyweight, ...values }: SetData): Target => ({
  kind,
  ...(bodyweight && { bodyweight }),
  ...Object.fromEntries(
    (Object.keys(fields) as Metric[]).filter((k) => values[k] != null).map((k) => [k, String(values[k])]),
  ),
});
/** The plan as the editor and the usual "save" expect it. No load is filled in. */
export function toPlan(x: Ready, swaps: Swaps, profile: Pick<Profile, "goal">): Plan {
  const { workouts, ...data } = x.draft;
  return {
    ...data,
    goal: profile.goal ? goals[profile.goal] : data.goal,
    workouts: workouts.map((w, i) => ({
      name: w.name,
      notes: "",
      weekdays: w.weekdays,
      exercises: w.exercises.map(({ sets }, e) => {
        const { exerciseId, name, muscleGroup, secondary, equipment, tracking, set } = chosen(x, swaps, i, e);
        return {
          exercise: { id: exerciseId, name, muscleGroup, secondary, equipment, tracking },
          notes: "",
          sets: sets.map(() => target(set)),
        };
      }),
    })),
  };
}
