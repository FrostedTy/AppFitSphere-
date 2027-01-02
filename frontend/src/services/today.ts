import { combine } from "../utils/analysis";
import type { Cache } from "../utils/execution";
import { dayOf } from "../utils/meals";
import type { Plan } from "../utils/plans";
import type { TodaySources } from "../utils/today";
import { savedHistory } from "./history";
import type { TrainingService } from "./training";

function activePlan(db: TrainingService) {
  const last = db.read<{ plan: Plan | null }>("launch-plan");
  if (last) return last.plan;
  const cache = db.read<Cache>("cache");
  return cache ? (cache.plans.find((p) => p.active && !p.archivedAt) ?? null) : undefined;
}
/** What this device already has about the day. Nothing is requested. */
export function todaySources(db: TrainingService, now: Date): TodaySources {
  const today = dayOf(now),
    history = savedHistory(db),
    sleep = db.sleep.read(),
    checkIn = db.checkIn.read();
  return {
    sessions: combine(history?.items ?? [], db.list()),
    workoutsKnown: !!history,
    plan: activePlan(db),
    sleep: sleep.rows,
    // Left undefined until the account answers or the person decides on this device.
    sleepKnown: sleep.consent !== undefined,
    checkIn: db.checkIn.on(today),
    checkInKnown: checkIn.consent !== undefined,
    meals: db.meals.onDay(today),
    water: db.meals.waterOn(today),
    diaryKnown: db.meals.known(today),
    goals: db.meals.read().goals,
  };
}
