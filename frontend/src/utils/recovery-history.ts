import { keyDay, monday, work, type Session } from "./analysis.ts";
import { questionKeys, questions, type CheckIn, type Question } from "./check-in.ts";
import { dayOf, shiftDay } from "./meals.ts";
import { conflicts, sleepDays, wokeDay, type SleepRow } from "./sleep.ts";

export const spans = [7, 30, 90] as const;
// null always means "not recorded". It never becomes zero and never enters an average.
export type HistoryDay = {
  day: string;
  workouts: string[];
  sleep: number | null;
  // Two records of the same night overlap, so the total waits for the person's choice.
  doubtful: boolean;
} & Record<Question, number | null>;
export type Measure = "sleep" | Question;
type Sources = { sleep: SleepRow[]; checkIns: CheckIn[]; sessions: Session[] };

/** One entry per day, oldest first, ending today. */
export function historyDays({ sleep, checkIns, sessions }: Sources, count: number, now = new Date()): HistoryDay[] {
  const today = dayOf(now),
    nights = new Map(sleepDays(sleep, now.getTime(), count).map((x) => [x.day, x.total])),
    doubtful = new Set(conflicts(sleep).flat().map(wokeDay)),
    answers = new Map(checkIns.map((x) => [x.day, x])),
    workouts = new Map<string, string[]>();
  for (const x of sessions)
    if (work(x)) workouts.set(keyDay(x), [...(workouts.get(keyDay(x)) ?? []), x.run.name]);
  return Array.from({ length: count }, (_, i) => {
    const day = shiftDay(today, i - count + 1),
      row = answers.get(day);
    return {
      day,
      workouts: workouts.get(day) ?? [],
      sleep: nights.get(day) ?? null,
      doubtful: doubtful.has(day),
      energy: row?.energy ?? null,
      fatigue: row?.fatigue ?? null,
      stress: row?.stress ?? null,
      recovery: row?.recovery ?? null,
    };
  });
}

/** Single days, or weeks from Monday when there are too many days to touch one by one. */
export function groupDays(days: HistoryDay[]): HistoryDay[][] {
  if (days.length <= 31) return days.map((x) => [x]);
  const weeks = new Map<string, HistoryDay[]>();
  for (const x of days) weeks.set(monday(x.day), [...(weeks.get(monday(x.day)) ?? []), x]);
  return [...weeks.values()];
}

/** The average uses only recorded days and says how many they were. */
export function average(days: HistoryDay[], measure: Measure) {
  const values = days.flatMap((x) => (x[measure] === null ? [] : [x[measure]]));
  return { count: values.length, value: values.length ? values.reduce((a, b) => a + b, 0) / values.length : null };
}
/** Under a quarter of the days, and never under four, the app says a trend cannot be seen yet. */
export const isFew = (count: number, days: number) => count < Math.max(4, Math.ceil(days / 4));
/** The answers are words, so their average is shown as the closest one and not as a grade. */
export const closest = (question: Question, value: number) =>
  questions[question].options[Math.min(4, Math.max(0, Math.round(value) - 1))].toLowerCase();
export const measures: Measure[] = ["sleep", ...questionKeys];
