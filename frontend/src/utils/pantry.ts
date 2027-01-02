import type { Training } from "./local";
import { normalize } from "./analysis.ts";
import { shiftDay, showDay } from "./meals.ts";

export const places = { fridge: "Geladeira", freezer: "Freezer", cupboard: "Armário" };
export type Place = keyof typeof places;
export const placeKeys = Object.keys(places) as Place[];
export const MAX_ITEMS = 200,
  MAX_NAME = 60,
  MAX_NOTE = 200,
  MAX_TYPED = 1000,
  MAX_AT_ONCE = 50;
// Days before the date typed from the package. A proposal of the plan, not a rule about food safety.
export const SOON = 3;

type Content = {
  name: string;
  place: Place;
  amount: number | null;
  unit: "g" | "ml" | "un" | null;
  // As on the package: YYYY-MM-DD, or YYYY-MM when it brings only the month.
  labelDate: string | null;
  openedOn: string | null;
  note: string | null;
  foodId: number | null;
};
export type Item = Content & { id: string; state: "have" | "finished"; at: string };

/** What can be chosen while typing. The account keeps only grams, milliliters and units. */
export const units = {
  g: { unit: "g", times: 1 },
  kg: { unit: "g", times: 1000 },
  ml: { unit: "ml", times: 1 },
  L: { unit: "ml", times: 1000 },
  un: { unit: "un", times: 1 },
} as const;
export type Unit = keyof typeof units;
const show = (n: number) => String(n).replace(".", ",");
export function amountOf(raw: string, unit: Unit): Pick<Content, "amount" | "unit"> {
  const text = raw.trim().replace(",", ".");
  if (!text) return { amount: null, unit: null };
  const amount = Math.round(Number(text) * units[unit].times * 100) / 100;
  if (!/^\d+(\.\d{1,3})?$/.test(text) || amount <= 0 || amount > 100000)
    throw Error("Confira a quantidade. Use um número maior que zero, ou deixe em branco.");
  return { amount, unit: units[unit].unit };
}
const shown = ({ amount, unit }: Pick<Content, "amount" | "unit">): { value: string; unit: Unit } =>
  amount === null || !unit
    ? { value: "", unit: "un" }
    : unit !== "un" && amount >= 1000 && Number.isInteger(amount)
      ? { value: show(amount / 1000), unit: unit === "g" ? "kg" : "L" }
      : { value: show(amount), unit };
export function amountText(x: Pick<Content, "amount" | "unit">) {
  const { value, unit } = shown(x);
  return !value ? "" : value + " " + (unit === "un" ? (x.amount === 1 ? "unidade" : "unidades") : unit);
}

/** DD/MM/AAAA, or MM/AAAA when the package brings only the month. */
export function labelOf(raw: string) {
  const text = raw.trim();
  if (!text) return null;
  const parts = text.split(/[/.-]/).map((x) => x.trim());
  const [year, month, day] = parts.reverse();
  const problem = Error("Confira a data do rótulo. Use DD/MM/AAAA ou MM/AAAA.");
  if (parts.length < 2 || parts.length > 3 || !/^20\d\d$/.test(year) || !/^\d{1,2}$/.test(month)) throw problem;
  const date = year + "-" + month.padStart(2, "0");
  if (Number(month) < 1 || Number(month) > 12) throw problem;
  if (day === undefined) return date;
  const full = date + "-" + day.padStart(2, "0");
  if (!/^\d{1,2}$/.test(day) || Number(day) < 1 || shiftDay(full, 0) !== full) throw problem;
  return full;
}
export const showLabel = (date: string) => date.split("-").reverse().join("/");
// A month counts until its last day.
function endOf(date: string) {
  if (date.length > 7) return date;
  const [y, m] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}
/** Only compares the date the person typed. It never says whether the food is good to eat. */
export function labelState(date: string | null, today: string): { soon: boolean; past: boolean; text: string } {
  if (!date) return { soon: false, past: false, text: "Sem data informada" };
  const end = endOf(date),
    days = Math.round((Date.parse(end) - Date.parse(today)) / 86400000),
    past = days < 0;
  return {
    soon: days <= SOON,
    past,
    text: past
      ? "A data que você informou, " + showLabel(date) + ", já passou. Confira o rótulo antes de usar."
      : "Data que você informou: " + showLabel(date) + (days > SOON ? "" : days === 0 ? ", hoje" : days === 1 ? ", amanhã" : ", em " + days + " dias"),
  };
}
export const openedText = (day: string) => "Aberto em " + showDay(day) + ". Depois de aberto, siga o prazo do rótulo.";

const byName = (a: Item, b: Item) => a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id);
export const atHome = (items: Item[]) => items.filter((x) => x.state === "have").sort(byName);
export const lookFirst = (items: Item[], today: string) =>
  atHome(items)
    .filter((x) => labelState(x.labelDate, today).soon)
    .sort((a, b) => endOf(a.labelDate!).localeCompare(endOf(b.labelDate!)));
const key = (name: string) => normalize(name).replace(/\s+/g, " ").trim();
/** What ran out lately and is not in the list again. */
export function finished(items: Item[], limit = 12) {
  const seen = new Set(atHome(items).map((x) => key(x.name)));
  return items
    .filter((x) => x.state === "finished")
    .sort((a, b) => b.at.localeCompare(a.at) || byName(a, b))
    .filter((x) => !seen.has(key(x.name)) && seen.add(key(x.name)))
    .slice(0, limit);
}
export const matches = (x: Item, query: string) => key(x.name + " " + (x.note ?? "")).includes(key(query));

const spoken: Record<string, string> = {
  um: "1", uma: "1", dois: "2", duas: "2", tres: "3", quatro: "4", cinco: "5", seis: "6", sete: "7", oito: "8", nove: "9", dez: "10",
};
const measures: [RegExp, Unit][] = [
  [/^(kg|quilos?|kilos?|quilogramas?)$/, "kg"],
  [/^(g|gramas?)$/, "g"],
  [/^(ml|mililitros?)$/, "ml"],
  [/^(l|litros?)$/, "L"],
  [/^(un|unidades?)$/, "un"],
];
export type Entry = Pick<Content, "name" | "amount" | "unit"> & {
  // Already in the same place, or repeated in the text.
  repeated: boolean;
};
function entryOf(text: string): Omit<Entry, "repeated"> {
  const words = text.split(" "),
    number = spoken[normalize(words[0])] ?? words[0],
    glued = number.match(/^(\d+(?:[.,]\d+)?)(kg|g|ml|l)$/i);
  const value = glued ? glued[1] : number;
  if (/^\d+([.,]\d{1,3})?$/.test(value)) {
    const named = glued ? glued[2] : (words[1] ?? ""),
      unit = measures.find(([x]) => x.test(normalize(named)))?.[1];
    let rest = words.slice(unit && !glued ? 2 : 1);
    if (unit && /^d[eo]$/i.test(rest[0] ?? "")) rest = rest.slice(1);
    if (rest.length)
      try {
        return { name: rest.join(" "), ...amountOf(value, unit ?? "un") };
      } catch {
        // An impossible amount stays in the name, where the person sees it.
      }
  }
  return { name: text, amount: null, unit: null };
}
/** What will be saved, shown before saving. Commas, lines and "e" separate items, and a comma inside a number does not. */
export function entries(raw: string, items: Item[], place: Place): Entry[] {
  const seen = new Set(atHome(items).filter((x) => x.place === place).map((x) => key(x.name)));
  return raw
    .replace(/(^|\s)v[ií]rgula(?=\s|$)/gi, ",")
    .split(/[;\n]|(?<!\d),|,(?!\d)|\s+e\s+(?!mei[oa]\b)/i)
    .map((x) => x.replace(/^[\s.,•*-]+|[\s.,!]+$/g, "").replace(/\s+/g, " "))
    .filter((x) => key(x).replace(/[^a-z0-9]/g, ""))
    .map((x) => {
      const entry = entryOf(x),
        repeated = seen.has(key(entry.name));
      seen.add(key(entry.name));
      return { ...entry, repeated };
    });
}

export type Draft = Record<"name" | "amount" | "label" | "note", string> & {
  place: Place;
  unit: Unit;
  openedOn: string | null;
  foodId: number | null;
};
export function draftOf(x: Item): Draft {
  const { value, unit } = shown(x);
  return {
    name: x.name,
    place: x.place,
    amount: value,
    unit,
    label: x.labelDate ? showLabel(x.labelDate) : "",
    openedOn: x.openedOn,
    note: x.note ?? "",
    foodId: x.foodId,
  };
}
const nameOf = (raw: string) => {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) throw Error("Escreva o nome do item.");
  if (name.length > MAX_NAME) throw Error("Use até " + MAX_NAME + " letras no nome: " + name.slice(0, 30) + "…");
  return name;
};
// The same limits as the server.
export function contentOf(draft: Draft): Content {
  const note = draft.note.trim();
  if (note.length > MAX_NOTE) throw Error("Use até " + MAX_NOTE + " letras na anotação.");
  return {
    name: nameOf(draft.name),
    place: draft.place,
    ...amountOf(draft.amount, draft.unit),
    labelDate: labelOf(draft.label),
    openedOn: draft.openedOn,
    note: note || null,
    foodId: draft.foodId,
  };
}

// Each item has its own request with its current state, so one refused item never holds the others.
type Job = { id: string; key: string; salt: string; action: "put" | "remove"; at: string; refused?: string };
type Book = {
  items: Item[];
  queue: Job[];
  version: number;
  // Absent until a server that knows the list answers. The list stays hidden until then.
  ready?: boolean;
};
export type Request = { action: "put" | "remove"; id: string; at: string; salt: string; owner: string } & Partial<Item>;
const same = (a: Content, b: Content) =>
  (["name", "place", "amount", "unit", "labelDate", "openedOn", "note", "foodId"] as const).every((k) => a[k] === b[k]);

export function pantryStore(store: Pick<Training, "read" | "write">, owner: string, uuid: () => string) {
  const read = (): Book => store.read<Book>("pantry16") ?? { items: [], queue: [], version: 0 };
  const save = (book: Book) => store.write("pantry16", { ...book, version: book.version + 1 });
  // Later than what this device already knows about the item, even when its clock is slow.
  const after = (...known: (string | undefined)[]) =>
    new Date(Math.max(Date.now(), ...known.map((x) => (x ? Date.parse(x) + 1 : 0)))).toISOString();
  const enqueue = (book: Book, id: string, action: Job["action"], at: string) => {
    // Only the latest state matters. If an earlier request arrived, this one is newer and prevails.
    book.queue = [...book.queue.filter((j) => j.id !== id), { id, key: uuid(), salt: uuid(), action, at }];
  };
  function room(book: Book, more: number) {
    if (atHome(book.items).length + more > MAX_ITEMS)
      throw Error("Limite de " + MAX_ITEMS + " itens. Tire o que acabou para guardar outros.");
  }
  function add(list: Pick<Content, "name" | "amount" | "unit">[], place: Place) {
    const book = read();
    if (!list.length) throw Error("Escreva pelo menos um item.");
    if (list.length > MAX_AT_ONCE) throw Error("Guarde até " + MAX_AT_ONCE + " itens por vez.");
    room(book, list.length);
    for (const { name, amount, unit } of list) {
      const item: Item = {
        id: uuid(), state: "have", at: after(), name: nameOf(name), place, amount, unit,
        labelDate: null, openedOn: null, note: null, foodId: null,
      };
      book.items.push(item);
      enqueue(book, item.id, "put", item.at);
    }
    save(book);
  }
  function put(book: Book, item: Item) {
    const old = book.items.find((x) => x.id === item.id),
      next = { ...item, at: after(old?.at, item.at, book.queue.find((j) => j.id === item.id)?.at) };
    if (next.state === "have" && old?.state !== "have") room(book, 1);
    book.items = [...book.items.filter((x) => x.id !== item.id), next];
    enqueue(book, item.id, "put", next.at);
    save(book);
  }
  const one = (book: Book, id: string) => {
    const item = book.items.find((x) => x.id === id);
    if (!item) throw Error("Este item não está mais na lista. Outro aparelho pode ter tirado.");
    return item;
  };
  function edit(id: string, content: Content) {
    const book = read(),
      item = one(book, id);
    if (!same(item, content)) put(book, { ...item, ...content });
  }
  function finish(id: string) {
    const book = read(),
      item = one(book, id);
    put(book, { ...item, state: "finished", amount: null, unit: null, labelDate: null, openedOn: null, note: null });
  }
  /** Bought again. Only the name, the place and the table food come back. */
  function again(id: string) {
    const book = read();
    put(book, { ...one(book, id), state: "have" });
  }
  function remove(id: string) {
    const book = read(),
      item = book.items.find((x) => x.id === id);
    if (!item) return;
    book.items = book.items.filter((x) => x.id !== id);
    enqueue(book, id, "remove", after(item.at));
    save(book);
  }
  /** Undoes what was just finished or removed, with the content it had. */
  const restore = (item: Item) => put(read(), item);

  async function drain(send: (body: Request, key: string) => Promise<{ id: string; action: string }>) {
    const tried = new Set<string>();
    for (;;) {
      const book = read(),
        job = book.queue.find((j) => !tried.has(j.key));
      if (!job) break;
      tried.add(job.key);
      const { id, action, at, salt } = job,
        item = book.items.find((x) => x.id === id);
      let refused = "";
      try {
        const ack = await send({ ...(action === "put" && item), id, action, at, salt, owner }, job.key);
        if (ack.id !== id || ack.action !== action) throw Error("Confirmação inválida.");
      } catch (e) {
        // Refused for what it contains. The others still go, and correcting the item makes a new request.
        if (![400, 409, 413].includes((e as { status?: number }).status!)) throw e;
        refused = (e as Error).message;
      }
      const latest = read(),
        mine = latest.queue.find((j) => j.key === job.key);
      // Changed meanwhile: the newer request goes in the next turn.
      if (!mine) continue;
      if (refused) mine.refused = refused;
      else latest.queue = latest.queue.filter((j) => j !== mine);
      save(latest);
    }
    if (read().queue.length) throw Error("Há itens que a conta não aceitou.");
  }
  async function pull(load: () => Promise<{ items: Item[] }>) {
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
  return { read, add, edit, finish, again, remove, restore, drain, pull };
}
