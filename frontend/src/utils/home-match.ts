import { normalize } from "./analysis.ts";
import { foods, searchFoods } from "./foods.ts";
import { words } from "./meal-idea.ts";
import { amountText, atHome, labelState, type Item } from "./pantry.ts";

// Compares only names. When in doubt the answer is "not found", never "you have it".
const participle = (word: string) => word.replace(/([aiu]d)a$/, "$1o");
const wordsOf = (text: string) => words(text).map(participle);
const setOf = (text: string) => new Set(wordsOf(text));
const connectives = setOf("de da do das dos em a o ao as os um uma");
// How it was prepared or kept does not change which food it is.
const preparation = setOf(
  "cozido cru crua grelhado assado frito frita refogado mexido fresco fresca congelado gelado quente picado fatiado ralado drenado " +
    "temperado maduro madura caseiro caseira inteiro inteira infusão conserva",
);
// Kinds that someone usually writes without, as "arroz" for white rice. Kinds that are another food stay out, as sweet potato.
const kinds = Object.fromEntries(
  Object.entries({
    arroz: "branco tipo agulhinha parboilizado",
    feijao: "carioca preto rajado jalo roxo rosinha",
    frango: "peito filé coxa sobrecoxa asa caipira",
    ovo: "galinha caipira branco vermelho",
    leite: "vaca integral desnatado semidesnatado uht",
    iogurte: "natural",
    pao: "trigo francês",
    macarrao: "trigo ovos espaguete penne parafuso",
    batata: "inglesa",
    banana: "prata nanica maçã ouro",
    maca: "fuji gala argentina verde",
    laranja: "pêra lima bahia",
    uva: "itália rubi",
    mamao: "formosa papaia",
    limao: "tahiti siciliano",
    alface: "crespa lisa americana roxa",
    tomate: "cereja italiano",
    cebola: "branca roxa",
    milho: "verde",
    aveia: "flocos",
    azeite: "oliva extra virgem",
    acucar: "refinado cristal",
    atum: "óleo ralado",
    sardinha: "óleo",
    queijo: "minas frescal mozarela prato",
    carne: "bovina moída acém patinho alcatra picanha maminha fraldinha lagarto músculo coxão mole duro contra filé miolo",
  }).map(([food, list]) => [food, setOf(list)]),
);
// Names used alone, as "patinho" for "carne, patinho".
const alone: [string, Set<string>][] = [
  ["carne", setOf("acém patinho alcatra picanha maminha fraldinha")],
  ["queijo", setOf("mozarela")],
];

const measure =
  "kg|g|gramas?|ml|l|litros?|quilos?|un|unidades?|colher(?:es)?|xicaras?|copos?|conchas?|fatias?|pedacos?|porcao|porcoes|pratos?|latas?|potes?|pacotes?|scoops?|files?";
const count = "\\d+(?:[.,/]\\d+)?|meio|meia|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez";
// "2 colheres de sopa de", "1,5 kg de", "lata de".
const amount = new RegExp(
  "^(?:(?:" + count + ")\\s*)?(?:(?:" + measure + ")(?:\\s*\\(?(?:de )?(?:sopa|cha|sobremesa)\\)?)?(?:\\s+chei[ao]s?)?\\s+de\\s+)?",
);
/** The words that tell which food it is, or none when nothing is left. */
function core(text: string) {
  const plain = normalize(text)
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(amount, "")
    .replace(/\b(sem|com) (pele|gordura|casca|sal|semente)\b/g, " ")
    .replace(/\d+([.,]\d+)?\s*(kg|g|ml|l|minutos?|%)?/g, " ");
  const all = wordsOf(plain).filter((x) => !connectives.has(x)),
    main = all.filter((x) => !preparation.has(x)),
    found = new Set(main.length ? main : all);
  for (const [food, names] of alone) if ([...names].some((x) => found.has(x))) found.add(food);
  return found;
}
const within = (a: Set<string>, b: Set<string>) => [...a].every((x) => b.has(x));
function sameFood(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return false;
  const [less, more] = a.size < b.size ? [a, b] : [b, a];
  if (!within(less, more)) return false;
  const extra = [...more].filter((x) => !less.has(x));
  return !extra.length || [...less].some((food) => Object.hasOwn(kinds, food) && extra.every((x) => kinds[food].has(x)));
}
/** Foods of the table to offer for a name, the same food first: for "leite", milk before condensed milk. */
export function linkable(name: string) {
  const { exact, rows } = searchFoods(name, 60),
    asked = core(name),
    same = rows.filter((x) => sameFood(asked, core(x.name)));
  return { exact, rows: [...same, ...rows.filter((x) => !same.includes(x))].slice(0, 3) };
}
/** What to remind when something is going to be bought. It never takes the item off the list. */
export function homeNotes(items: Item[], today: string) {
  const list = atHome(items).map((item) => ({ item, name: core(item.name) }));
  return (name: string) => {
    const asked = core(name),
      found = list.filter((x) => sameFood(x.name, asked)).map(({ item }) => {
        const amount = amountText(item);
        return item.name + (amount ? ", " + amount : "") + (labelState(item.labelDate, today).past ? ", com a data já passada" : "");
      });
    return found.length ? "Você anotou que tem em casa: " + found.join("; ") + "." : "";
  };
}
/** Whether the list has the same food, without a past date. It says nothing about the amount. */
export function usableAtHome(items: Item[], today: string) {
  const list = atHome(items).filter((x) => !labelState(x.labelDate, today).past).map((x) => core(x.name));
  return (name: string) => list.some((x) => sameFood(x, core(name)));
}

const tableNames = new Set(foods.map((x) => normalize(x.name)));
const weighed = /\s*\(\d+(?:[.,]\d+)?\s*(?:g|ml)\)\s*$/i;
/** The foods written in the name of a meal. */
export function partsOf(name: string): string[] {
  const parts = name.split(" + ").flatMap((part) => {
    const plain = part.replace(weighed, "").trim();
    // Names from the table or from an estimate have commas inside. Only free text is split.
    if (plain !== part.trim() || tableNames.has(normalize(plain))) return [plain];
    return plain
      .replace(/\b(com|sem) (pele|gordura|casca|sal)\b/gi, " ")
      .replace(/(^|\s)c\/\s*/gi, "$1com ")
      .split(/[;\n+]|(?<!\d),|,(?!\d)|(?<!\d)\/|\/(?!\d)|\s+(?:e|com)\s+(?!mei[oa]\b)/i);
  });
  const seen = new Set<string>();
  return parts
    .map((x) => x.replace(/^[\s.,•*-]+|[\s.,!]+$/g, "").replace(/\s+/g, " "))
    .filter((x) => !/^sem\s/i.test(x) && core(x).size && !seen.has(normalize(x)) && seen.add(normalize(x)));
}

export type HomeMatch = {
  found: Item[];
  missing: string[];
  // On the list, but the date the person typed has passed.
  past: Item[];
};
/** Compares meals with the list. It reads only names, so it never says that a meal can be prepared. */
export function homeMatcher(items: Item[], today: string) {
  const list = atHome(items).map((item) => {
    const linked = foods.find((x) => x.id === item.foodId);
    return {
      item,
      past: labelState(item.labelDate, today).past,
      names: [core(item.name), ...(linked ? [core(linked.name)] : [])],
    };
  });
  return (name: string): HomeMatch => {
    const match: HomeMatch = { found: [], missing: [], past: [] };
    for (const part of partsOf(name)) {
      const asked = core(part),
        rows = list.filter((x) => x.names.some((y) => sameFood(y, asked))),
        good = rows.find((x) => !x.past),
        target = good ? match.found : rows.length ? match.past : null,
        item = (good ?? rows[0])?.item;
      if (!target) match.missing.push(part);
      else if (!target.includes(item)) target.push(item);
    }
    return match;
  };
}
