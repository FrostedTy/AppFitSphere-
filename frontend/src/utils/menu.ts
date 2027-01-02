import type { Training } from "./local";
import { homeNotes, usableAtHome } from "./home-match.ts";
import { latestStore, type Request as Sent } from "./latest.ts";
import { kinds, macroKeys, shiftDay, type Dish, type Favorite, type Kind, type Macro } from "./meals.ts";
import { amountText, atHome, labelState, shopKey, toBuy, type Entry, type Item } from "./pantry.ts";
import { dishFor, eatenOf, MAX_SERVINGS, toShop, type Recipe } from "./recipes.ts";

export const MAX_A_DAY = 15,
  MAX_TEXT = 200,
  // How far the screen goes. The account erases weeks older than 60 days, because a plan is not a history.
  WEEKS_BACK = 8,
  WEEKS_AHEAD = 4;
export const meals: Kind[] = ["breakfast", "lunch", "snack", "dinner"];

export type Content = {
  day: string;
  meal: Kind;
  name: string;
  // A recipe keeps its number, so a later correction of the recipe counts here too.
  recipeId: string | null;
  // What the person intends to eat, and how much to buy for and prepare. Zero is for leftovers.
  portions: number | null;
  cook: number | null;
  // Values of a favorite meal when it was planned.
  dish: (Record<Macro, number | null> & { portion: string | null }) | null;
};
export type Planned = Content & { id: string; at: string; state: "planned" | "eaten" };

/** Monday of the week of a day. */
export function weekOf(day: string) {
  const weekday = new Date(day + "T00:00Z").getUTCDay();
  return shiftDay(day, -((weekday + 6) % 7));
}
export const daysOf = (monday: string) => Array.from({ length: 7 }, (_, i) => shiftDay(monday, i));
const weekdays = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
export const weekday = (day: string) => weekdays[(new Date(day + "T00:00Z").getUTCDay() + 6) % 7];
export const shortDay = (day: string) => day.slice(8) + "/" + day.slice(5, 7);
export const onDay = (items: Planned[], day: string) =>
  items
    .filter((x) => x.day === day)
    .sort((a, b) => meals.indexOf(a.meal) - meals.indexOf(b.meal) || a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id));

const show = (n: number) => String(n).replace(".", ",");
export const recipeFor = (x: Pick<Content, "recipeId">, recipes: Recipe[]) => recipes.find((y) => y.id === x.recipeId);
const unknown = { calories: null, proteinGrams: null, carbohydratesGrams: null, fatGrams: null };
/** What fills in the draft of the diary. Nothing here registers a meal. */
export function dishOfPlan(x: Content, recipes: Recipe[]): Dish {
  const recipe = recipeFor(x, recipes);
  if (recipe) return { ...dishFor(recipe, { portions: x.portions! }), kind: x.meal };
  const portion = x.portions === null ? null : show(x.portions) + (x.portions < 2 ? " porção" : " porções");
  return { ...unknown, portion, ...x.dish, name: x.name, kind: x.meal };
}
export const titleOf = (x: Content, recipes: Recipe[]) => recipeFor(x, recipes)?.name ?? x.name;
export function detailOf(x: Content, recipes: Recipe[]) {
  if (!x.recipeId) return x.dish?.portion ?? "";
  const mine = show(x.portions!) + (x.portions! < 2 ? " porção" : " porções");
  return (
    mine +
    (x.cook === 0 ? " · sobra, sem preparar" : x.cook !== x.portions ? " · preparar " + show(x.cook!) : "") +
    (recipeFor(x, recipes) ? "" : " · a receita foi excluída")
  );
}

export type MenuDraft = {
  day: string;
  meal: Kind | null;
  from: "recipe" | "favorite" | "text";
  recipeId: string | null;
  // The favorite chosen, as it will be kept.
  favorite: { name: string; dish: NonNullable<Content["dish"]> } | null;
  text: string;
  portions: string;
  cook: string;
};
export const blankMenu = (day: string, from: MenuDraft["from"]): MenuDraft => ({
  day, meal: null, from, recipeId: null, favorite: null, text: "", portions: "1", cook: "1",
});
export const menuDraft = (x: Content): MenuDraft => ({
  ...blankMenu(x.day, x.recipeId ? "recipe" : x.dish ? "favorite" : "text"),
  meal: x.meal,
  recipeId: x.recipeId,
  favorite: x.dish && { name: x.name, dish: x.dish },
  text: x.recipeId || x.dish ? "" : x.name,
  ...(x.recipeId && { portions: show(x.portions!), cook: show(x.cook!) }),
});
export const pickFavorite = (x: Favorite): MenuDraft["favorite"] => ({
  name: x.name.slice(0, 2000),
  dish: { portion: x.portion, ...(Object.fromEntries(macroKeys.map((k) => [k, x[k]])) as Record<Macro, number | null>) },
});
// The same limits as the server.
export function planOf(draft: MenuDraft, recipes: Recipe[], old?: Content): Content {
  if (!draft.meal) throw Error("Escolha a refeição do dia: café da manhã, almoço, lanche ou jantar.");
  const base = { day: draft.day, meal: draft.meal, recipeId: null, portions: null, cook: null, dish: null };
  if (draft.from === "favorite") {
    if (!draft.favorite) throw Error("Escolha uma refeição favorita.");
    return { ...base, ...draft.favorite };
  }
  if (draft.from === "text") {
    const name = draft.text.trim().replace(/\s+/g, " ");
    if (!name) throw Error("Escreva o que você pretende comer.");
    if (name.length > MAX_TEXT) throw Error("Use até " + MAX_TEXT + " letras.");
    return { ...base, name };
  }
  // A recipe removed later keeps the name it had.
  const name = recipes.find((x) => x.id === draft.recipeId)?.name ?? (old?.recipeId === draft.recipeId ? old?.name : undefined);
  if (!draft.recipeId || !name) throw Error("Escolha uma receita.");
  const cook = draft.cook.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(cook) || Number(cook) > MAX_SERVINGS)
    throw Error("Porções a preparar: use um número de 0 a " + MAX_SERVINGS + ". Zero serve para sobras.");
  let portions: number;
  try {
    portions = (eatenOf(draft.portions, "portions") as { portions: number }).portions;
  } catch {
    throw Error("Porções que você vai comer: use um número maior que zero, até " + MAX_SERVINGS + ".");
  }
  return { ...base, name, recipeId: draft.recipeId, portions, cook: Number(cook) };
}

const alike = (a: Content, b: Content) => a.meal === b.meal && a.recipeId === b.recipeId && a.name === b.name;
/** The week before, to review before saving. Days that already passed stay out, and so does what is already planned. */
export const repeatable = (items: Planned[], monday: string, today: string): Content[] =>
  daysOf(shiftDay(monday, -7)).flatMap((from) => {
    const day = shiftDay(from, 7);
    if (day < today) return [];
    const there = onDay(items, day);
    return onDay(items, from)
      .filter((x) => !there.some((y) => alike(x, y)))
      .map(({ meal, name, recipeId, portions, cook, dish }) => ({ day, meal, name, recipeId, portions, cook, dish }));
  });

type Need = Omit<Entry, "repeated"> & {
  key: string;
  // Also asked for in spoons, cups or without an amount, which cannot be added.
  more: boolean;
  // At least one recipe counts it in the values. Salt and water usually do not.
  counts: boolean;
};
const clean = (n: number) => Math.round(n * 100) / 100;
/** Adds the ingredients of the planned recipes. Only the same name in the same unit is added. */
function needsOf(planned: Content[], recipes: Recipe[]): Need[] {
  const list: Need[] = [],
    loose: Need[] = [];
  for (const x of planned) {
    const recipe = recipeFor(x, recipes);
    if (!recipe || !x.cook) continue;
    for (const part of recipe.ingredients) {
      const key = shopKey(part.name),
        counts = part.count !== "no",
        { amount, unit } = toShop(part);
      const old = (amount === null ? loose : list).find((y) => y.key === key && y.unit === unit);
      // The exact share of each recipe. Rounding comes only at the end.
      const share = amount === null ? null : (part.amount! * x.cook) / recipe.servings;
      if (!old) (amount === null ? loose : list).push({ key, name: part.name, amount: share, unit, more: false, counts });
      else {
        if (share !== null) old.amount = old.amount! + share;
        old.counts ||= counts;
      }
    }
  }
  for (const x of loose) {
    const same = list.find((y) => y.key === x.key);
    if (!same) list.push(x);
    else {
      same.more = true;
      same.counts ||= x.counts;
    }
  }
  return list.map((x) => {
    // Nobody buys half an egg.
    const amount = x.amount === null ? null : x.unit === "un" ? Math.ceil(clean(x.amount)) : Math.max(0.01, clean(x.amount));
    if (amount !== null && amount > 100000) throw Error(x.name + ": quantidade alta demais para a lista de compras.");
    return { ...x, amount };
  });
}
export type BuyRow = Need & {
  // Same name, same unit and a known amount. Anything else is only mentioned.
  home: number;
  listed: number;
  // null when there is no amount to compare.
  buy: number | null;
  // Whether it starts checked.
  missing: boolean;
  notes: string[];
};
const code = (x: Pick<Need, "key" | "unit">) => x.key + "|" + (x.unit ?? "");
/**
 * What the recipes from today until a day ask for, less what the person has and what is already on the list.
 * It always starts today, so what is at home is never promised to two days.
 */
export function buyRows(items: Planned[], recipes: Recipe[], pantry: Item[], today: string, until: string): BuyRow[] {
  const needs = needsOf(items.filter((x) => x.state === "planned" && x.day >= today && x.day <= until), recipes);
  const stock = atHome(pantry).filter((x) => !labelState(x.labelDate, today).past),
    { buy: wanted, cart } = toBuy(pantry),
    list = [...wanted, ...cart],
    note = homeNotes(pantry, today),
    has = usableAtHome(pantry, today);
  const sum = (rows: Item[], x: Need) =>
    x.amount === null ? 0 : clean(rows.filter((y) => shopKey(y.name) === x.key && y.unit === x.unit).reduce((n, y) => n + (y.amount ?? 0), 0));
  return needs
    .map((x) => {
      const home = sum(stock, x),
        listed = sum(list, x),
        known = list.some((y) => shopKey(y.name) === x.key),
        buy = x.amount === null ? null : Math.max(0, clean(x.amount - home - listed)),
        left = buy === null ? null : x.unit === "un" ? Math.ceil(buy) : buy;
      // It is there, in another unit or without an amount. Only the person knows whether it is enough.
      const unsure = (!home && has(x.name)) || (!listed && known);
      const notes = [note(x.name)];
      if (!listed && known) notes.push("Já está nas compras" + (x.amount === null ? "." : ", em outra medida ou sem quantidade."));
      if (x.more) notes.push("Também há uma parte em colheres, xícaras ou sem quantidade, que não entra na soma.");
      if (unsure) notes.push("Confira se basta.");
      return { ...x, home, listed, buy: left, missing: x.counts && left !== 0 && !unsure, notes: notes.filter(Boolean) };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}
/** The sum in words: what is needed, what there is and what is left to buy. */
export function sumText(x: BuyRow) {
  if (x.amount === null) return "Sem quantidade para somar";
  const say = (amount: number) => amountText({ amount, unit: x.unit });
  return [
    "Preciso de " + say(x.amount),
    x.home > 0 && "tenho " + say(x.home),
    x.listed > 0 && "já nas compras, " + say(x.listed),
    x.buy ? "comprar " + say(x.buy) : "não falta",
  ].filter(Boolean).join(" · ");
}
/** Planned meals whose ingredients the app does not know. */
export const outside = (items: Planned[], recipes: Recipe[], today: string, until: string) => [
  ...new Set(
    items
      .filter((x) => x.state === "planned" && x.day >= today && x.day <= until && (x.dish || (x.recipeId && x.cook && !recipeFor(x, recipes))))
      .map((x) => x.name),
  ),
];

/** What the last sum asked for. It stays in this device, only to notice that something changed. */
export type Snapshot = { from: string; until: string; rows: Record<string, { name: string; need: number | null; missing: number }> };
const missingOf = (x: BuyRow) => (x.missing ? (x.buy ?? 1) : 0);
function wholeOf(items: Planned[], recipes: Recipe[], from: string, until: string) {
  // Meals already eaten still count, so registering one does not look like a change.
  return needsOf(items.filter((x) => x.day >= from && x.day <= until), recipes);
}
export function snapshot(items: Planned[], recipes: Recipe[], pantry: Item[], today: string, until: string): Snapshot {
  const rows: Snapshot["rows"] = {};
  for (const x of wholeOf(items, recipes, today, until)) rows[code(x)] = { name: x.name, need: x.amount, missing: 0 };
  for (const x of buyRows(items, recipes, pantry, today, until)) rows[code(x)].missing = missingOf(x);
  return { from: today, until, rows };
}
/** Names that now need more or less than in the last sum, or nothing. */
export function changedSince(last: Snapshot | null, items: Planned[], recipes: Recipe[], pantry: Item[], today: string) {
  if (!last || last.until < today) return null;
  const more = buyRows(items, recipes, pantry, today, last.until)
    .filter((x) => missingOf(x) > (last.rows[code(x)]?.missing ?? 0) + 0.005)
    .map((x) => x.name);
  const now = new Map(wholeOf(items, recipes, last.from, last.until).map((x) => [code(x), x.amount]));
  const less = Object.entries(last.rows)
    .filter(([key, x]) => !now.has(key) || (x.need ?? 0) > (now.get(key) ?? 0) + 0.005)
    .map(([, x]) => x.name);
  return more.length || less.length ? { more, less } : null;
}

export type Request = Sent<Planned>;
const plain = ({ day, meal, name, recipeId, portions, cook, dish }: Content): Content => ({ day, meal, name, recipeId, portions, cook, dish });
// The account gives back the values of a favorite in another order.
const same = (a: Content, b: Content) => {
  const text = ({ dish, ...x }: Content) => JSON.stringify([x.day, x.meal, x.name, x.recipeId, x.portions, x.cook, dish && [dish.portion, ...macroKeys.map((k) => dish[k])]]);
  return text(a) === text(b);
};
export function menuStore(store: Pick<Training, "read" | "write">, owner: string, uuid: () => string) {
  const core = latestStore<Planned>(store, "menu17", owner, uuid, {
    lost: "Esta refeição não está mais na semana. Outro aparelho pode ter tirado.",
    refused: "Há refeições planejadas que a conta não aceitou.",
  });
  const { read, save, one, insert, replace, remove, drain, pull } = core;
  function room(items: Planned[]) {
    const count: Record<string, number> = {};
    for (const x of items)
      if ((count[x.day] = (count[x.day] ?? 0) + 1) > MAX_A_DAY) throw Error("Limite de " + MAX_A_DAY + " itens por dia, em " + shortDay(x.day) + ".");
  }
  function add(list: Content[]) {
    const book = read();
    if (!list.length) throw Error("Escolha pelo menos uma refeição.");
    for (const x of list) insert(book, { ...plain(x), state: "planned" });
    room(book.items);
    save(book);
  }
  function edit(id: string, content: Content) {
    const book = read(),
      item = one(book, id);
    if (same(item, content)) return;
    replace(book, { ...item, ...plain(content) });
    if (item.day !== content.day) room(book.items);
    save(book);
  }
  /** The person registered it in the diary, or takes the mark back. The diary itself does not change here. */
  function mark(id: string, state: Planned["state"]) {
    const book = read(),
      item = one(book, id);
    if (item.state === state) return;
    replace(book, { ...item, state });
    save(book);
  }
  function restore(items: Planned[]) {
    const book = read();
    items.forEach((x) => replace(book, x));
    save(book);
  }
  return { read, add, edit, mark, remove, restore, drain, pull };
}
export const mealName = (x: Pick<Content, "meal">) => kinds[x.meal];
