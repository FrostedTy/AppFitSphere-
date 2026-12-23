import type { Block, Plan } from "./plans";
export const countLabel = (
  n: number,
  singular: string,
  plural = singular + "s",
) => n + " " + (n === 1 ? singular : plural);
export function orderedBlocks(blocks: Block[]) {
  return blocks
    .slice()
    .sort((a, b) => Math.min(...a.weekdays, 8) - Math.min(...b.weekdays, 8));
}
export function launchOptions(plan: Plan | null, date: Date) {
  const weekday = date.getDay() || 7;
  const blocks = plan && !plan.archivedAt ? orderedBlocks(plan.workouts) : [];
  const today = blocks.filter((b) => b.weekdays.includes(weekday));
  return {
    weekday,
    blocks,
    today,
    frequency: new Set(blocks.flatMap((b) => b.weekdays)).size,
  };
}

export function estimatedMinutes(block: Block) {
  let seconds = 0;
  for (const item of block.exercises) {
    if (!item.sets.length) return null;
    for (const set of item.sets) {
      if (!Number(set.seconds) || set.restSeconds == null || String(set.restSeconds).trim() === "") return null;
      seconds += Number(set.seconds) + Number(set.restSeconds);
    }
  }
  return seconds > 0 && Number.isFinite(seconds) ? Math.ceil(seconds / 60) : null;
}
