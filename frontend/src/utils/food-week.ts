import { dayOf, macroKeys, shiftDay, totals, type Goals, type Macro, type Meal } from "./meals.ts";

/** Fewer complete days than this are shown, never compared. */
export const MIN_DAYS = 4;
/** Distance from the goal, in percent, that makes the app offer a review. */
const FAR = 15;
export const SNOOZE_DAYS = 28;

// "days" counts the complete days where every meal has this value. Under MIN_DAYS there is no average.
export type Mean = { mean: number | null; days: number };
export type Period = { days: string[]; values: Record<Macro, Mean> };
export type Review = { key: Macro; mean: number; goal: number };
/** What the person answered about the review card. It stays in this device. */
export type ReviewChoice = { until?: string; off?: boolean };
export type Diary = { rows: Meal[]; completeDays?: string[]; goals?: Goals; goalsAt?: string | null };

/** Averages of the days the person marked. Unmarked days and missing values never count as zero. */
export function foodWeek({ rows, completeDays = [], goals, goalsAt }: Diary, today: string, choice: ReviewChoice = {}) {
  const marked = new Set(completeDays),
    byDay = new Map<string, Meal[]>();
  for (const x of rows) {
    const day = dayOf(x.consumedAt);
    if (!marked.has(day)) continue;
    const list = byDay.get(day);
    if (list) list.push(x);
    else byDay.set(day, [x]);
  }
  // Today is still open until the person marks it.
  const end = byDay.has(today) ? today : shiftDay(today, -1);
  const period = (length: number, skip = 0): Period => {
    const days = Array.from({ length }, (_, i) => shiftDay(end, i - skip - length + 1)).filter((d) => byDay.has(d)),
      sums = days.map((d) => totals(byDay.get(d)!));
    const one = (key: Macro): Mean => {
      const known = sums.flatMap(({ [key]: { sum, missing } }) => (missing || sum === null ? [] : [sum]));
      return {
        days: known.length,
        mean: known.length < MIN_DAYS ? null : known.reduce((a, b) => a + b, 0) / known.length,
      };
    };
    return { days, values: Object.fromEntries(macroKeys.map((k) => [k, one(k)])) as Record<Macro, Mean> };
  };
  const last = period(7),
    before = period(7, 7),
    both = period(14);
  // A new goal needs two weeks of its own before the app asks again.
  const settled = !goalsAt || dayOf(goalsAt) <= shiftDay(end, -13),
    quiet = !!choice.off || (!!choice.until && today < choice.until);
  const review: Review[] = [];
  if (goals && settled && !quiet)
    for (const key of macroKeys) {
      const goal = goals[key],
        now = last.values[key].mean,
        old = before.values[key].mean,
        mean = both.values[key].mean;
      if (!goal || now === null || old === null || mean === null) continue;
      const far = (x: number) => Math.abs(x - goal) * 100 > goal * FAR;
      if (far(now) && far(old) && now > goal === old > goal) review.push({ key, mean, goal });
    }
  return { week: last, month: period(28), review };
}
