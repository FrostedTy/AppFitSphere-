import { mealOf, type Food, type Item } from "./foods.ts";
import { isEstimate, macroKeys, type Macro } from "./meals.ts";

export type Estimate = {
  // Values per 100 g. null means the AI could not tell.
  items: (Record<Macro, number | null> & { name: string; grams: number | null })[];
  // Requests left today.
  left: number;
  simulated: boolean;
};
const value = (x: unknown) => x === null || (typeof x === "number" && Number.isFinite(x) && x >= 0);
export const validEstimate = (x: Estimate | undefined): x is Estimate =>
  Array.isArray(x?.items) &&
  typeof x.left === "number" &&
  x.items.every((i) => !!i && typeof i.name === "string" && !!i.name && value(i.grams) && macroKeys.every((k) => value(i[k])));

export const isAi = (food: Food) => !!food.source && isEstimate(food.source);
/** The draft joins the list the person is building. A new estimate replaces the previous one, not the other foods. */
export function withEstimate(items: Item[], estimate: Estimate, photo: boolean): Item[] {
  const kept = items.filter((x) => !isAi(x.food)),
    first = Math.max(0, ...items.map((x) => x.key)) + 1;
  return [
    ...kept,
    ...estimate.items.map(({ grams, ...food }, i) => ({
      key: first + i,
      food: { ...food, id: "ai-" + (first + i), source: photo ? ("IMAGE" as const) : ("TEXT" as const) },
      grams: grams === null ? "" : String(grams).replace(".", ","),
    })),
  ];
}
/** Totals exactly as estimated, or null when the person still had to inform a quantity. */
export function untouched(items: Item[]): Record<Macro, number | null> | null {
  try {
    return mealOf(items.filter((x) => isAi(x.food)));
  } catch {
    return null;
  }
}
