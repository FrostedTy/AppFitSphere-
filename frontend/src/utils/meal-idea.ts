import { normalize } from "./analysis.ts";
import { regional } from "./foods.ts";
import type { HomeMatch } from "./home-match.ts";
import { isLowGoal, macroKeys, recents, sameDish, totals, type Dish, type Favorite, type Goals, type Kind, type Macro, type Meal } from "./meals.ts";

export const MAX_WORDS = 30,
  MAX_WORD = 40;
const LIMIT = 3;

// "camarões" and "camarão", "nozes" and "noz" are the same word here.
const singular = (word: string) => {
  const one = word
    .replace(/(oes|aes|aos)$/, "ao")
    .replace(/([aeiou])ns$/, "$1m")
    .replace(/([aeiou][rz])es$/, "$1")
    .replace(/([aeou])is$/, "$1l");
  return regional[one] ?? (one === word && word.length > 3 ? word.replace(/s$/, "") : one);
};
export const words = (text: string) =>
  normalize(text)
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map((x) => regional[x] ?? singular(x))
    .map((x) => regional[x] ?? x);
// Leaving one meal too many out is better than one too few, so longer words also match their beginnings and gender.
const like = (word: string, avoided: string) =>
  word === avoided ||
  (avoided.length > 3 && word.startsWith(avoided)) ||
  (avoided.length > 4 && word.replace(/[ao]$/, "") === avoided.replace(/[ao]$/, ""));
/** Reads only the text that was registered. It does not know the ingredients, so it does not protect from allergies. */
export function avoids(dish: Pick<Dish, "name" | "portion">, list: string[]) {
  const text = words(dish.name + " " + (dish.portion ?? ""));
  return list.some((phrase) => {
    const asked = words(phrase);
    return !!asked.length && text.some((_, i) => asked.every((x, j) => i + j < text.length && like(text[i + j], x)));
  });
}
/** Adds what was typed, one or more words separated by commas. The limits are the same as the server's. */
export function withWords(list: string[], typed: string) {
  const next = [...list];
  for (const raw of typed.split(/[,;\n]/)) {
    const word = raw.trim().replace(/\s+/g, " ");
    if (!word) continue;
    if (!words(word).length) throw Error("Use letras ou números em cada palavra.");
    if (word.length > MAX_WORD) throw Error("Use até " + MAX_WORD + " letras em cada palavra.");
    if (!next.some((x) => normalize(x) === normalize(word))) next.push(word);
  }
  if (next.length === list.length) throw Error(typed.trim() ? "Essa palavra já está na lista." : "Escreva uma palavra.");
  if (next.length > MAX_WORDS) throw Error("Limite de " + MAX_WORDS + " palavras. Remova uma para adicionar outra.");
  return next;
}

// A meal has to fit these. Passing the protein goal only adds a notice, because it does not rule a meal out.
const ceilings: Macro[] = ["calories", "carbohydratesGrams", "fatGrams"];
export type Idea = {
  dish: Favorite | Meal;
  favorite: boolean;
  recipe: boolean;
  fits: { key: Macro; value: number; left: number }[];
  // Goals that could not be checked, because the meal or the day lacks the value.
  unchecked: Macro[];
  proteinOver: number | null;
  // Present only when the person asked to use the list of what is at home.
  home?: HomeMatch;
};
export type Ideas = { avoided: number } & (
  | { status: "goals" | "low" | "empty" | "none" }
  | { status: "reached" | "incomplete"; keys: Macro[] }
  // Some meals fit, but none has a name of the list. "past" was left out by the date the person typed.
  | { status: "home"; past: HomeMatch["past"] }
  | { status: "ok"; ideas: Idea[] }
);
const usual = (hour: number): Kind | null =>
  hour < 5 ? null : hour < 11 ? "breakfast" : hour < 15 ? "lunch" : hour < 18 ? "snack" : "dinner";
const round = (n: number) => Math.round(n * 100) / 100;

/** Meals the person already registered or saved that fit what is left of the goals of the day. */
export function mealIdeas(
  {
    rows,
    favorites,
    goals,
    avoid = [],
    lowGoal,
    recipes = [],
  }: {
    rows: Meal[];
    favorites: Favorite[];
    goals?: Goals;
    avoid?: string[];
    lowGoal?: number | null;
    // One portion of each recipe, with its ingredients to compare and all its words to avoid.
    recipes?: { dish: Favorite; parts: string; text: string }[];
  },
  eaten: Meal[],
  hour: number,
  // Chooses among what already fits. It never brings back a meal that was left out.
  home?: (name: string) => HomeMatch,
): Ideas {
  const asked = ceilings.filter((k) => goals?.[k]);
  if (!asked.length) return { status: "goals", avoided: 0 };
  // Saying that such a goal was reached, or that nothing fits, would push the person to eat even less.
  if (isLowGoal(goals!.calories, lowGoal)) return { status: "low", avoided: 0 };
  const sums = totals(eaten),
    left = (k: Macro) => round(goals![k]! - (sums[k].sum ?? 0));
  const reached = asked.filter((k) => left(k) <= 0);
  if (reached.length) return { status: "reached", keys: reached, avoided: 0 };
  // What is left is unknown when a meal of today lacks the value.
  const open = asked.filter((k) => !sums[k].missing);
  if (!open.length || (goals!.calories && !open.includes("calories")))
    return { status: "incomplete", keys: asked.filter((k) => sums[k].missing), avoided: 0 };

  const all: (Favorite | Meal)[] = [...favorites],
    own = new Map<Favorite | Meal, (typeof recipes)[number]>(recipes.map((x) => [x.dish, x]));
  for (const x of recents(rows, Infinity)) if (!all.some((y) => sameDish(x, y))) all.push(x);
  // A recipe already registered or saved would appear twice. The recipe knows its ingredients, so it stays.
  const known = recipes.map((x) => x.dish);
  all.splice(0, all.length, ...all.filter((x) => !known.some((y) => sameDish({ ...x, kind: null }, y))), ...known);
  if (!all.length) return { status: "empty", avoided: 0 };
  const allowed = all.filter((x) => !avoids({ name: own.get(x)?.text ?? x.name!, portion: x.portion }, avoid)),
    avoided = all.length - allowed.length,
    now = usual(hour);
  const starred = new Set<Favorite | Meal>(favorites);
  const ideas = allowed.flatMap((dish, i) => {
    const fits = open.flatMap((key) => (dish[key] === null ? [] : [{ key, value: dish[key], left: left(key) }]));
    if (!fits.length || (goals!.calories && dish.calories === null) || fits.some((x) => x.value > x.left)) return [];
    const unchecked = macroKeys.filter((k) => goals![k] && (dish[k] === null || !!sums[k].missing));
    const over =
      goals!.proteinGrams && !unchecked.includes("proteinGrams") ? round(dish.proteinGrams! - left("proteinGrams")) : 0;
    const idea: Idea = { dish, favorite: starred.has(dish), recipe: own.has(dish), fits, unchecked, proteinOver: over > 0 ? over : null };
    // What was not eaten today first, then fully checked, the usual meal of this hour, favorites and the latest.
    if (home) idea.home = home(own.get(dish)?.parts ?? dish.name!);
    const order = [
      +eaten.some((x) => sameDish(idea.recipe ? { ...x, kind: null } : x, dish)),
      // With the list, the fewest foods not found and then the most found.
      idea.home ? idea.home.missing.length + idea.home.past.length : 0,
      idea.home ? -idea.home.found.length : 0,
      unchecked.length,
      +!(now && dish.kind === now),
      +!idea.favorite,
      i,
    ];
    return [{ idea, order }];
  });
  if (!ideas.length) return { status: "none", avoided };
  const usable = home ? ideas.filter((x) => x.idea.home!.found.length) : ideas;
  if (!usable.length)
    return { status: "home", avoided, past: [...new Set(ideas.flatMap((x) => x.idea.home!.past))] };
  usable.sort((a, b) => {
    const at = a.order.findIndex((x, i) => x !== b.order[i]);
    return at < 0 ? 0 : a.order[at] - b.order[at];
  });
  return { status: "ok", avoided, ideas: usable.slice(0, LIMIT).map((x) => x.idea) };
}
