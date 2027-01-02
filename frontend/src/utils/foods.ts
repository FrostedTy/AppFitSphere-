import { taco } from "../data/taco.ts";
import { normalize } from "./analysis.ts";
import { isEstimate, lookedUp, macroKeys, type Dish, type Macro, type Source } from "./meals.ts";

// Per 100 g of edible portion, or per 100 ml of a drink with a package. null means the source does not inform it.
export type Food = Record<Macro, number | null> & {
  // Number in the table, barcode or position in the estimate.
  id: number | string;
  name: string;
  // Absent in foods from the table.
  source?: "OPEN_FOOD_FACTS" | "TEXT" | "IMAGE";
  unit?: "g" | "ml";
  serving?: number | null;
};
export const foods: Food[] = taco.map(([id, name, calories, proteinGrams, carbohydratesGrams, fatGrams]) => ({
  id,
  name,
  calories,
  proteinGrams,
  carbohydratesGrams,
  fatGrams,
}));
export const credit =
  "Fonte: Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição revisada e ampliada, NEPA/UNICAMP, 2011.";

const words = (x: string) => normalize(x).split(/[^a-z0-9]+/).filter(Boolean);
const index = foods.map((food) => ({
  food,
  words: words(food.name),
  raw: /\bcrua?\b/.test(food.name),
}));
const ignored = new Set(["de", "da", "do", "das", "dos", "com", "e", "em", "a", "o"]);
// Regional names for foods that the table lists under another one. Without a prototype, so a typed "constructor" is just a word.
export const regional: Record<string, string> = Object.assign(Object.create(null), {
  aipim: "mandioca",
  macaxeira: "mandioca",
  mexerica: "tangerina",
  bergamota: "tangerina",
  jerimum: "abobora",
  mussarela: "mozarela",
  mucarela: "mozarela",
});
// "cozida" also finds "cozido", and "ovos" finds "ovo".
export const stem = (word: string) => {
  const one = word.length > 3 ? word.replace(/s$/, "") : word;
  return one.length > 4 ? one.replace(/[ao]$/, "") : one;
};
/** Foods with every word typed or, when there is none, those with the most words in common. */
export function searchFoods(query: string, limit = 30): { exact: boolean; total: number; rows: Food[] } {
  const asked = [...new Set(words(query).filter((x) => !ignored.has(x)))].map((x) => regional[x] ?? x);
  // The table calls white rice "tipo 1" and "tipo 2".
  if (asked.includes("arroz") && asked.includes("branco")) asked[asked.indexOf("branco")] = "tipo";
  if (asked.join("").length < 2) return { exact: true, total: 0, rows: [] };
  const found = index.flatMap(({ food, words, raw }) => {
    let hits = 0,
      score = 0;
    asked.forEach((word, i) => {
      const root = stem(word);
      const at = words.findIndex((x) => x === word || stem(x) === root),
        near = at < 0 ? words.findIndex((x) => x.startsWith(root)) : at;
      if (near < 0) return;
      hits++;
      // Whole words, the first word typed and names that begin with it come first. Then what is ready to eat.
      score += (at < 0 ? 0 : 4) + (near === 0 ? 3 : 0) + (i === 0 ? 1 : 0);
    });
    return hits ? [{ food, hits, score, raw }] : [];
  });
  const most = Math.max(0, ...found.map((x) => x.hits)),
    best = found.filter((x) => x.hits === most).sort((a, b) => b.score - a.score || +a.raw - +b.raw || +a.food.id - +b.food.id);
  return { exact: most === asked.length, total: best.length, rows: best.slice(0, limit).map((x) => x.food) };
}

export type Item = { key: number; food: Food; grams: string };
export function gramsOf(raw: string) {
  const text = raw.trim().replace(",", ".");
  if (!/^\d+(\.\d)?$/.test(text) || Number(text) <= 0 || Number(text) > 5000)
    throw Error("Use uma quantidade maior que zero, até 5000, com até uma casa decimal.");
  return Number(text);
}
// Works in whole tenths, so adding portions does not accumulate binary rounding.
export const portionOf = (per100: number, grams: number) => Math.round(per100 * 10) * Math.round(grams * 10);
export const rounded = (units: number, key: Macro) =>
  key === "calories" ? Math.round(units / 10000) : Math.round(units / 1000) / 10;
export function valuesOf(items: { food: Food; grams: number }[]): Record<Macro, number | null> {
  const one = (key: Macro) => {
    let sum = 0;
    for (const { food, grams } of items) {
      const per100 = food[key];
      // One food without the value leaves the whole meal without it. It never counts as zero.
      if (per100 === null) return null;
      sum += portionOf(per100, grams);
    }
    return items.length ? rounded(sum, key) : null;
  };
  return {
    calories: one("calories"),
    proteinGrams: one("proteinGrams"),
    carbohydratesGrams: one("carbohydratesGrams"),
    fatGrams: one("fatGrams"),
  };
}
const show = (n: number) => String(n).replace(".", ",");
export function mealOf(items: Item[]): Omit<Dish, "kind"> {
  if (!items.length) throw Error("Escolha pelo menos um alimento.");
  const list = items.map(({ food, grams }) => {
    try {
      return { food, grams: gramsOf(grams) };
    } catch (e) {
      throw Error(food.name + ": " + (e as Error).message.replace(/^U/, "u"));
    }
  });
  const many = list.length > 1,
    unitOf = (food: Food) => food.unit ?? "g";
  // Grams and milliliters are never added together.
  const totals = (["g", "ml"] as const).flatMap((unit) => {
    const sum = list.reduce((sum, x) => sum + (unitOf(x.food) === unit ? x.grams : 0), 0);
    return sum ? [show(Math.round(sum * 10) / 10) + " " + unit] : [];
  });
  return {
    name: list.map((x) => x.food.name + (many ? " (" + show(x.grams) + " " + unitOf(x.food) + ")" : "")).join(" + "),
    portion: totals.join(" e ") + (many ? " no total" : ""),
    ...valuesOf(list),
  };
}

/** Where the values of a meal built here come from. */
export function originOf(items: Item[]): Source {
  // One estimated food is enough for the total to be an estimate.
  const estimate = items.find((x) => x.food.source && isEstimate(x.food.source));
  if (estimate) return estimate.food.source!;
  const packages = items.filter((x) => x.food.source).length;
  return !packages ? "TACO" : packages === items.length ? "OPEN_FOOD_FACTS" : "MIXED";
}

const same = (a: Record<Macro, number | null>, b: Record<Macro, number | null>) =>
  macroKeys.every((k) => a[k] === b[k]);
/** The origin follows the values: a looked up one only while they are exactly the ones it gave. */
export function sourceOf(
  dish: Dish,
  given: (Record<Macro, number | null> & { source: Source }) | null,
  meal: (Record<Macro, number | null> & { source: string }) | undefined,
  rows: (Record<Macro, number | null> & { name: string | null; source: string })[],
): Source | undefined {
  if (macroKeys.every((k) => dish[k] === null)) return meal && !own(meal.source) ? undefined : "MANUAL";
  // An estimate corrected by hand is still an estimate.
  if (given && (same(dish, given) || isEstimate(given.source))) return given.source;
  if (meal && same(dish, meal)) return own(meal.source) ? meal.source : undefined;
  // Repeating a meal or a favorite keeps the origin of the values that were copied.
  const copied = rows.find((x) => x.source !== "MANUAL" && known(x.source) && x.name === dish.name && same(dish, x));
  if (copied) return copied.source as Source;
  return meal && !own(meal.source) ? undefined : "MANUAL";
}
const known = (source: string) => source in lookedUp || isEstimate(source);
/** Whether a new record saved as an estimate differs from what the AI answered. */
export function adjustedFrom(
  dish: Dish,
  base: Record<Macro, number | null> | null | undefined,
  rows: (Record<Macro, number | null> & { name: string | null; source: string; edited: boolean })[],
) {
  // undefined: no estimate in this record, so it repeats an earlier one.
  if (base === undefined)
    return !!rows.find((x) => isEstimate(x.source) && x.name === dish.name && same(dish, x))?.edited;
  return base === null || !same(dish, base);
}
const own = (source: string): source is Source => source === "MANUAL" || source in lookedUp;
