import type { Training } from "./local";
import { normalize } from "./analysis.ts";
import { foods, portionOf, rounded } from "./foods.ts";
import { words } from "./meal-idea.ts";
import { macroKeys, macros, type Dish, type Favorite, type Macro } from "./meals.ts";
import { amountText, entryOf, MAX_NAME, separate, spoken, units as weights, type Entry } from "./pantry.ts";

export const MAX_RECIPES = 100,
  MAX_PARTS = 30,
  MAX_TITLE = 80,
  MAX_METHOD = 4000,
  MAX_SERVINGS = 50;

// Kitchen measures have no fixed weight, so they never become grams on their own.
const kitchen = {
  tbsp: ["colher de sopa", "colheres de sopa"],
  dessert: ["colher de sobremesa", "colheres de sobremesa"],
  tsp: ["colher de chá", "colheres de chá"],
  cup: ["xícara", "xícaras"],
  glass: ["copo", "copos"],
  clove: ["dente", "dentes"],
  slice: ["fatia", "fatias"],
  pinch: ["pitada", "pitadas"],
} as const;
type Kitchen = keyof typeof kitchen;
type Weight = keyof typeof weights;
export type PartUnit = Weight | Kitchen;
export const partUnits: [PartUnit, string][] = [
  ...(Object.keys(weights) as Weight[]).map((k): [PartUnit, string] => [k, k === "un" ? "unidades" : k]),
  ...(Object.keys(kitchen) as Kitchen[]).map((k): [PartUnit, string] => [k, kitchen[k][0]]),
];
export type Part = {
  name: string;
  amount: number | null;
  unit: "g" | "ml" | "un" | Kitchen | null;
  // Weight of the whole amount, when it was not given in grams.
  grams: number | null;
  // Number in the food table. Only the person links it.
  foodId: number | null;
  // It counts in the values, it does not, or it is frying fat and nobody knows how much stayed.
  count: "yes" | "no" | "fry";
};
export type Content = {
  name: string;
  servings: number;
  minutes: number | null;
  method: string | null;
  readyGrams: number | null;
  ingredients: Part[];
};
export type Recipe = Content & { id: string; rev: string };

const show = (n: number) => String(n).replace(".", ",");
const isKitchen = (unit: string | null): unit is Kitchen => !!unit && unit in kitchen;
export function partText({ amount, unit }: Pick<Part, "amount" | "unit">) {
  if (amount === null || !unit) return "";
  if (unit === "un") return show(amount) + (amount < 2 ? " unidade" : " unidades");
  return isKitchen(unit) ? show(amount) + " " + kitchen[unit][amount < 2 ? 0 : 1] : amountText({ amount, unit });
}
export const gramsIn = (x: Part) => (x.unit === "g" ? x.amount : x.grams);
export const foodOf = (x: Pick<Part, "foodId">) => foods.find((y) => y.id === x.foodId);
export const isFat = (name: string) => /\b(oleo|azeite|banha|gordura|manteiga|margarina)\b/.test(normalize(name));
// Offered together, because almost every recipe has them. Only the person decides.
export const isSaltOrWater = (name: string) => /^(sal|agua|gelo)\b(?! de coco| tonica)/.test(normalize(name));

/** What is missing for an ingredient to count, or nothing. */
export const lacks = (x: Part) =>
  x.count !== "yes" ? "" : !foodOf(x) ? (gramsIn(x) === null ? "alimento da tabela e peso" : "alimento da tabela") : gramsIn(x) === null ? "peso" : "";
type Values = Record<Macro, number | null>;
/** Adds the ingredients and takes a share of the total. An ingredient without a value is never counted as zero. */
export function valuesFor(recipe: Pick<Content, "ingredients">, share: number): Values {
  const used = recipe.ingredients.filter((x) => x.count === "yes");
  const one = (key: Macro) => {
    let sum = 0;
    for (const x of used) {
      const per100 = foodOf(x)?.[key] ?? null,
        grams = gramsIn(x);
      if (per100 === null || grams === null) return null;
      sum += portionOf(per100, grams);
    }
    return used.length ? rounded(sum * share, key) : null;
  };
  return Object.fromEntries(macroKeys.map((k) => [k, one(k)])) as Values;
}
/** Which ingredients leave each value without an answer. */
export function gapsOf(recipe: Pick<Content, "ingredients">): string[] {
  return recipe.ingredients
    .filter((x) => x.count === "yes")
    .flatMap((x) => {
      const need = lacks(x);
      if (need) return [x.name + ": falta " + need];
      const food = foodOf(x)!,
        keys = macroKeys.filter((k) => food[k] === null).map((k) => macros[k].label.toLowerCase());
      return keys.length ? [x.name + ": a tabela não informa " + keys.join(", ")] : [];
    });
}
export const hasFry = (recipe: Pick<Content, "ingredients">) => recipe.ingredients.some((x) => x.count === "fry");

/** A portion, or a weight when the person measured the food ready. It only fills in the draft of the diary. */
export function dishFor(recipe: Content, eaten: { portions: number } | { grams: number }): Dish {
  const byWeight = "grams" in eaten;
  if (byWeight && !recipe.readyGrams) throw Error("Informe o peso da receita pronta para registrar por gramas.");
  return {
    name: recipe.name,
    kind: null,
    portion:
      (byWeight ? show(eaten.grams) + " g" : show(eaten.portions) + (eaten.portions < 2 ? " porção" : " porções")) +
      (hasFry(recipe) ? ", sem contar o óleo da fritura" : ""),
    ...valuesFor(recipe, byWeight ? eaten.grams / recipe.readyGrams! : eaten.portions / recipe.servings),
  };
}
export function eatenOf(raw: string, unit: "portions" | "grams") {
  const text = raw.trim().replace(",", "."),
    most = unit === "grams" ? 5000 : MAX_SERVINGS;
  if (!/^\d+(\.\d{1,2})?$/.test(text) || Number(text) <= 0 || Number(text) > most)
    throw Error("Confira quanto você comeu. Use um número maior que zero, até " + most + ".");
  return unit === "grams" ? { grams: Number(text) } : { portions: Number(text) };
}

const tidy = (n: number) => (n >= 10 ? Math.round(n * 10) / 10 : Math.round(n * 100) / 100);
/** The same recipe for more or fewer people. Nothing is saved. */
export const scaled = (recipe: Content, servings: number): Part[] =>
  servings === recipe.servings
    ? recipe.ingredients
    : recipe.ingredients.map((x) => ({
        ...x,
        amount: x.amount === null ? null : tidy((x.amount * servings) / recipe.servings),
        grams: x.grams === null ? null : tidy((x.grams * servings) / recipe.servings),
      }));
/** How an ingredient goes to the shopping list. Nobody buys half an egg, and a spoon does not say what to buy. */
export function toShop({ name, amount, unit }: Part): Omit<Entry, "repeated"> {
  if (amount === null || !unit || isKitchen(unit)) return { name, amount: null, unit: null };
  if (amount > 100000) throw Error(name + ": quantidade alta demais para a lista de compras.");
  return { name, amount: unit === "un" ? Math.ceil(amount) : amount, unit };
}

/** What the meal ideas compare. Frying fat of unknown amount hides calories, so such a recipe stays out. */
export const ideasFrom = (recipes: Recipe[]): { dish: Favorite; parts: string; text: string }[] =>
  recipes
    .filter((x) => !hasFry(x))
    .map((x) => ({
      dish: { ...dishFor(x, { portions: 1 }), id: x.id },
      parts: x.ingredients.filter((y) => y.count !== "no").map((y) => y.name).join(" + "),
      text: textOf(x),
    }));
/** Every ingredient, because a word to avoid may be in something that does not count in the values. */
export const textOf = (x: Content) => [x.name, ...x.ingredients.flatMap((y) => [y.name, foodOf(y)?.name ?? ""])].join(" ; ");

const fractions: [RegExp, string][] = [
  [/½/g, " 1/2"],
  [/¼/g, " 1/4"],
  [/¾/g, " 3/4"],
  // "1 e 1/2" and "1 1/2".
  [/(\d+)\s+(?:e\s+)?1\/2(?!\d)/g, "$1,5"],
  [/(\d+)\s+(?:e\s+)?1\/4(?!\d)/g, "$1,25"],
  [/(\d+)\s+(?:e\s+)?3\/4(?!\d)/g, "$1,75"],
  [/(\d+)\s+(?:e\s+)?1\/3(?!\d)/g, "$1,33"],
  [/(\d+)\s+(?:e\s+)?2\/3(?!\d)/g, "$1,67"],
  [/(?<![\d/])1\/2(?!\d)/g, "0,5"],
  [/(?<![\d/])1\/4(?!\d)/g, "0,25"],
  [/(?<![\d/])3\/4(?!\d)/g, "0,75"],
  [/(?<![\d/])1\/3(?!\d)/g, "0,33"],
  [/(?<![\d/])2\/3(?!\d)/g, "0,67"],
];
const measures: [string, Kitchen][] = [
  ["colher(?:es)?\\s*\\(?\\s*(?:de\\s+)?sopa\\)?", "tbsp"],
  ["colher(?:es)?\\s*\\(?\\s*(?:de\\s+)?sobremesa\\)?", "dessert"],
  ["colher(?:es)?\\s*\\(?\\s*(?:de\\s+)?ch[aá]\\)?", "tsp"],
  ["x[ií]caras?(?:\\s*\\(?\\s*(?:de\\s+)?ch[aá]\\)?)?", "cup"],
  ["copos?", "glass"],
  ["dentes?", "clove"],
  ["fatias?", "slice"],
  ["pitadas?", "pinch"],
];
const number = "(\\d+(?:[.,]\\d+)?|mei[oa]|[a-zê]+)";
const spoons = measures.map(
  ([text, unit]): [RegExp, Kitchen] => [
    new RegExp("^" + number + "\\s+" + text + "(?:\\s+(?:bem\\s+)?(?:chei|ras)[ao]s?)?(\\s+e\\s+mei[oa])?\\s+(?:d[eoa]\\s+)?(.+)$", "i"),
    unit,
  ],
);
const half = (raw: string) => (/^mei[oa]$/i.test(raw) ? "0,5" : (spoken[normalize(raw)] ?? raw));
/** Ingredients typed or dictated, shown before entering the recipe. */
export function partsFrom(raw: string): Part[] {
  const plain = fractions.reduce((text, [from, to]) => text.replace(from, to), raw);
  return separate(plain).map((text) => {
    const blank = { grams: null, foodId: null, count: "yes" as const };
    for (const [pattern, unit] of spoons) {
      const match = text.match(pattern);
      if (!match) continue;
      const amount = Number(half(match[1]).replace(",", ".")) + (match[2] ? 0.5 : 0);
      if (amount > 0 && amount <= 1000) return { ...blank, name: match[3], amount: Math.round(amount * 100) / 100, unit };
    }
    const entry = entryOf(text.replace(/^mei[oa]\s+/i, "0,5 "));
    return { ...blank, ...entry, name: entry.name.replace(/\s+(a|à) gosto$/i, "") };
  });
}

export type PartDraft = { key: number; name: string; amount: string; unit: PartUnit; grams: string; foodId: number | null; count: Part["count"] };
export type RecipeDraft = Record<"name" | "servings" | "minutes" | "ready" | "method", string> & { parts: PartDraft[] };
export const blankRecipe: RecipeDraft = { name: "", servings: "", minutes: "", ready: "", method: "", parts: [] };
const typed = (n: number | null) => (n === null ? "" : show(n));
export function partDraft(x: Part, key: number): PartDraft {
  const large = (x.unit === "g" || x.unit === "ml") && x.amount !== null && x.amount >= 1000;
  return {
    key,
    name: x.name,
    amount: typed(large ? x.amount! / 1000 : x.amount),
    unit: large ? (x.unit === "g" ? "kg" : "L") : (x.unit ?? "g"),
    grams: typed(x.grams),
    foodId: x.foodId,
    count: x.count,
  };
}
export const recipeDraft = (x: Content): RecipeDraft => ({
  name: x.name,
  servings: String(x.servings),
  minutes: typed(x.minutes),
  ready: typed(x.readyGrams),
  method: x.method ?? "",
  parts: x.ingredients.map(partDraft),
});
export const addParts = (old: PartDraft[], more: Part[]) => {
  const next = Math.max(-1, ...old.map((x) => x.key)) + 1;
  return [...old, ...more.map((x, i) => partDraft(x, next + i))];
};
function measure(raw: string, times: number, what: string) {
  const text = raw.trim().replace(",", ".");
  if (!text) return null;
  const value = Math.round(Number(text) * times * 100) / 100;
  if (!/^\d+(\.\d{1,5})?$/.test(text) || value <= 0 || value > 100000)
    throw Error(what + ": use um número maior que zero, ou deixe em branco.");
  return value;
}
export function partOf(x: PartDraft): Part {
  const name = x.name.trim().replace(/\s+/g, " ");
  if (!name) throw Error("Escreva o nome de cada ingrediente.");
  if (name.length > MAX_NAME) throw Error("Use até " + MAX_NAME + " letras em cada ingrediente: " + name.slice(0, 30) + "…");
  const spoon = isKitchen(x.unit) ? x.unit : null,
    weight = spoon ? null : weights[x.unit as Weight],
    amount = measure(x.amount, weight?.times ?? 1, name + ", quantidade"),
    unit = amount === null ? null : (spoon ?? weight!.unit);
  return {
    name,
    amount,
    unit,
    grams: unit === "g" ? null : measure(x.grams, 1, name + ", peso em gramas"),
    foodId: x.foodId,
    count: x.count,
  };
}
// The same limits as the server.
export function recipeOf(draft: RecipeDraft): Content {
  const name = draft.name.trim().replace(/\s+/g, " "),
    method = draft.method.trim();
  const whole = (raw: string, most: number, what: string) => {
    const text = raw.trim();
    if (!/^\d+$/.test(text) || Number(text) < 1 || Number(text) > most)
      throw Error(what + ": use um número inteiro de 1 a " + most + ".");
    return Number(text);
  };
  if (!name) throw Error("Escreva o nome da receita.");
  if (name.length > MAX_TITLE) throw Error("Use até " + MAX_TITLE + " letras no nome da receita.");
  const servings = whole(draft.servings, MAX_SERVINGS, "Porções"),
    minutes = draft.minutes.trim() ? whole(draft.minutes, 1440, "Tempo em minutos") : null;
  if (!draft.parts.length) throw Error("Acrescente pelo menos um ingrediente.");
  if (draft.parts.length > MAX_PARTS) throw Error("Use até " + MAX_PARTS + " ingredientes. Você tem " + draft.parts.length + ".");
  if (method.length > MAX_METHOD) throw Error("Use até " + MAX_METHOD + " letras no modo de preparo.");
  return {
    name,
    servings,
    minutes,
    method: method || null,
    readyGrams: measure(draft.ready, 1, "Peso da receita pronta"),
    ingredients: draft.parts.map(partOf),
  };
}
export const byTitle = (items: Recipe[]) =>
  [...items].sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id));
export function findRecipes(items: Recipe[], query: string) {
  const asked = words(query);
  return byTitle(items).filter((x) => {
    const text = words(textOf(x));
    return asked.every((w) => text.some((y) => y.startsWith(w)));
  });
}

type Job = {
  id: string;
  key: string;
  action: "put" | "remove";
  // Versions this device already knew, so an edit from another one is noticed instead of replaced.
  from: string[];
  sent?: boolean;
  refused?: string;
};
type Book = {
  items: Recipe[];
  queue: Job[];
  version: number;
  // Absent until a server that knows recipes answers. The screen stays hidden until then.
  ready?: boolean;
  // What the person has to know about versions written in two places.
  notice?: string;
};
export type Request = { action: "put" | "remove"; id: string; owner: string; from: string[] } & Partial<Recipe>;
const plain = ({ name, servings, minutes, method, readyGrams, ingredients }: Content): Content => ({
  name, servings, minutes, method, readyGrams, ingredients,
});
// The account gives back the fields of each ingredient in another order.
const sameContent = (a: Content, b: Content) => {
  const text = (x: Content) =>
    JSON.stringify([x.name, x.servings, x.minutes, x.method, x.readyGrams, x.ingredients.map((y) => [y.name, y.amount, y.unit, y.grams, y.foodId, y.count])]);
  return text(a) === text(b);
};

export function recipeStore(store: Pick<Training, "read" | "write">, owner: string, uuid: () => string) {
  const read = (): Book => store.read<Book>("recipes17") ?? { items: [], queue: [], version: 0 };
  const save = (book: Book) => store.write("recipes17", { ...book, version: book.version + 1 });
  function enqueue(book: Book, id: string, action: Job["action"], known?: string) {
    const last = book.queue.find((j) => j.id === id),
      mine = book.items.find((x) => x.id === id)?.rev;
    // A request already sent may have been applied, so its version is known here too.
    const from = [...(last?.from ?? []), ...(last && !last.sent ? [] : [known ?? mine])].filter((x): x is string => !!x);
    book.queue = [...book.queue.filter((j) => j !== last), { id, key: uuid(), action, from: [...new Set(from)].slice(-50) }];
  }
  function insert(book: Book, content: Content, id = uuid()) {
    book.items.push({ ...plain(content), id, rev: uuid() });
    book.queue.push({ id, key: uuid(), action: "put", from: [] });
    return id;
  }
  /** "opened" is the version the person started from. Returns the recipe that now has the text. */
  function keep(content: Content, opened?: Pick<Recipe, "id" | "rev">) {
    const book = read(),
      old = book.items.find((x) => x.id === opened?.id);
    if (old && old.rev === opened!.rev) {
      if (sameContent(old, content)) return old.id;
      enqueue(book, old.id, "put");
      book.items = book.items.map((x) => (x === old ? { ...plain(content), id: old.id, rev: uuid() } : x));
      save(book);
      return old.id;
    }
    if (book.items.length >= MAX_RECIPES) throw Error("Limite de " + MAX_RECIPES + " receitas. Exclua uma para guardar outra.");
    // Changed or removed on another device while it was open here: both texts stay.
    const id = insert(book, old ? copyOf(content) : content);
    if (old) book.notice = told(old.name);
    save(book);
    return id;
  }
  const copyOf = (x: Content): Content => ({ ...x, name: x.name.slice(0, MAX_TITLE - 8).trimEnd() + " (cópia)" });
  const told = (name: string) => "“" + name + "” também mudou em outro aparelho. As duas versões foram guardadas, e a sua ficou como cópia.";
  function remove(id: string) {
    const book = read(),
      item = book.items.find((x) => x.id === id);
    if (!item) return;
    const last = book.queue.find((j) => j.id === id);
    // Never sent, so the account has nothing to remove.
    if (last && !last.sent && !last.from.length) book.queue = book.queue.filter((j) => j !== last);
    else enqueue(book, id, "remove");
    book.items = book.items.filter((x) => x.id !== id);
    save(book);
  }
  /** Undoes a removal. */
  function restore(items: Recipe[]) {
    const book = read();
    for (const item of items) {
      if (book.items.some((x) => x.id === item.id)) continue;
      enqueue(book, item.id, "put", item.rev);
      book.items.push({ ...item, rev: uuid() });
    }
    save(book);
  }
  function understood() {
    const { notice, ...book } = read();
    save(book);
  }

  async function drain(send: (body: Request, key: string) => Promise<{ id: string; action: string; conflict?: boolean }>) {
    const tried = new Set<string>();
    for (;;) {
      const book = read(),
        job = book.queue.find((j) => !tried.has(j.key));
      if (!job) break;
      tried.add(job.key);
      const { id, action, from } = job,
        item = book.items.find((x) => x.id === id);
      if (!job.sent) {
        job.sent = true;
        save(book);
      }
      let refused = "",
        conflict = false;
      try {
        const ack = await send({ ...(action === "put" && item), id, action, from, owner }, job.key);
        if (ack.id !== id || ack.action !== action) throw Error("Confirmação inválida.");
        conflict = !!ack.conflict;
      } catch (e) {
        // Refused for what it contains. The others still go, and correcting the recipe makes a new request.
        if (![400, 409, 413].includes((e as { status?: number }).status!)) throw e;
        refused = (e as Error).message;
      }
      const latest = read(),
        mine = latest.queue.find((j) => j.key === job.key);
      // Changed meanwhile: the newer request goes in the next turn.
      if (!mine) continue;
      if (refused) {
        mine.refused = refused;
        mine.sent = false;
      } else {
        latest.queue = latest.queue.filter((j) => j !== mine);
        const text = latest.items.find((x) => x.id === id);
        if (conflict && action === "put" && text) {
          // The other version comes back in the next reading. This text becomes another recipe, in the same local write.
          latest.items = latest.items.filter((x) => x !== text);
          insert(latest, copyOf(text));
          latest.notice = told(text.name);
        } else if (conflict) latest.notice = "Uma receita que você excluiu mudou em outro aparelho, por isso foi mantida. Confira a lista.";
      }
      save(latest);
    }
    if (read().queue.length) throw Error("Há receitas que a conta não aceitou.");
  }
  async function pull(load: () => Promise<{ items: Recipe[] }>) {
    const before = read().version,
      { items } = await load(),
      book = read();
    // Something changed during the reading, so the answer may be older than this device.
    if (book.version !== before) return;
    const waiting = new Set(book.queue.map((j) => j.id));
    save({
      ...book,
      ready: true,
      items: [...items.filter((x) => !waiting.has(x.id)), ...book.items.filter((x) => waiting.has(x.id))],
    });
  }
  return { read, keep, remove, restore, understood, drain, pull };
}
