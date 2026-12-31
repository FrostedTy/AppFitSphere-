import type { Training } from "./local";
import { localTime } from "./body.ts";

export const kinds = { breakfast: "Café da manhã", lunch: "Almoço", dinner: "Jantar", snack: "Lanche" };
export type Kind = keyof typeof kinds;
export const macros = {
  calories: { label: "Calorias", unit: "kcal", max: 20000 },
  proteinGrams: { label: "Proteína", unit: "g", max: 5000 },
  carbohydratesGrams: { label: "Carboidratos", unit: "g", max: 5000 },
  fatGrams: { label: "Gorduras", unit: "g", max: 5000 },
};
export type Macro = keyof typeof macros;
export const macroKeys = Object.keys(macros) as Macro[];
// null means "not informed". It is never shown or added up as zero.
export type Dish = Record<Macro, number | null> & { name: string; kind: Kind | null; portion: string | null };
export type Favorite = Dish & { id: string };
export type Meal = Omit<Dish, "name"> & {
  id: string;
  name: string | null;
  // A source created by a later version must not hide the diary.
  source: string;
  consumedAt: string;
  edited: boolean;
};
export const origin = ({ source, edited }: Pick<Meal, "source" | "edited">) =>
  source === "MANUAL"
    ? "Manual"
    : source === "TEXT" || source === "IMAGE"
      ? edited
        ? "Estimativa por IA, corrigida por você"
        : "Estimativa por IA"
      : "Outra origem";

export const dayOf = (at: string | Date) => localTime(new Date(at)).slice(0, 10);
export function shiftDay(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
export const startOf = (day: string) => new Date(day + "T00:00").toISOString();
export const showDay = (day: string) => day.split("-").reverse().join("/");

export type Draft = Record<Macro | "name" | "portion" | "date" | "time", string> & { kind: Kind | null };
const typed = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));
export function draftOf(meal: Partial<Meal | Favorite>, when: string): Draft {
  const [day, time] = when.split(" ");
  return {
    name: meal.name ?? "",
    kind: meal.kind ?? null,
    portion: meal.portion ?? "",
    date: showDay(day),
    time,
    calories: typed(meal.calories ?? null),
    proteinGrams: typed(meal.proteinGrams ?? null),
    carbohydratesGrams: typed(meal.carbohydratesGrams ?? null),
    fatGrams: typed(meal.fatGrams ?? null),
  };
}
function amount(raw: string, key: Macro) {
  const text = raw.trim().replace(",", ".");
  if (!text) return null;
  const { label, max, unit } = macros[key];
  if (!/^\d+(\.\d{1,2})?$/.test(text) || Number(text) > max)
    throw Error(label + ": use um número entre 0 e " + max + " " + unit + ", com até duas casas.");
  return Number(text);
}
// The same limits as the server. A value it refused would block everything queued after it.
export function dishOf(draft: Draft): Dish {
  const name = draft.name.trim(),
    portion = draft.portion.trim();
  if (!name) throw Error("Escreva o que você comeu.");
  if (name.length > 5000) throw Error("O nome está longo demais.");
  if (portion.length > 100) throw Error("Use até 100 caracteres na porção.");
  return {
    name,
    kind: draft.kind,
    portion: portion || null,
    calories: amount(draft.calories, "calories"),
    proteinGrams: amount(draft.proteinGrams, "proteinGrams"),
    carbohydratesGrams: amount(draft.carbohydratesGrams, "carbohydratesGrams"),
    fatGrams: amount(draft.fatGrams, "fatGrams"),
  };
}
export function momentOf({ date, time }: Pick<Draft, "date" | "time">, now = Date.now()) {
  const day = date.trim().split("/").reverse().join("-"),
    hour = time.trim(),
    at = new Date(day + "T" + hour);
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || !/^\d\d:\d\d$/.test(hour) || localTime(at) !== day + " " + hour)
    throw Error("Confira a data e o horário. Use DD/MM/AAAA e HH:MM.");
  if (+at > now) throw Error("O horário ainda não chegou. Registre depois de comer.");
  return at.toISOString();
}
// Only compares what the person typed. Fiber, alcohol and rounding explain small differences.
export function mismatch(x: Record<Macro, number | null>): number | null {
  const { calories, proteinGrams: p, carbohydratesGrams: c, fatGrams: f } = x;
  if (calories === null || p === null || c === null || f === null) return null;
  const expected = Math.round(p * 4 + c * 4 + f * 9);
  return Math.abs(expected - calories) > Math.max(50, calories * 0.2) ? expected : null;
}
export type Total = { sum: number | null; missing: number };
export function totals(rows: Meal[]): Record<Macro, Total> {
  const one = (key: Macro): Total => {
    const known = rows.flatMap((x) => (x[key] === null ? [] : [x[key]]));
    return {
      sum: known.length ? Math.round(known.reduce((a, b) => a + b, 0) * 100) / 100 : null,
      missing: rows.length - known.length,
    };
  };
  return {
    calories: one("calories"),
    proteinGrams: one("proteinGrams"),
    carbohydratesGrams: one("carbohydratesGrams"),
    fatGrams: one("fatGrams"),
  };
}
export const incomplete = (all: Record<Macro, Total>) => {
  const list = macroKeys.filter((k) => all[k].missing).map((k) => macros[k].label.toLowerCase());
  return list.length ? "Total incompleto. Há refeições sem: " + list.join(", ") + "." : "";
};
const text = (x: Pick<Meal, Macro | "name" | "kind" | "portion">) =>
  JSON.stringify([x.name, x.kind, x.portion, ...macroKeys.map((k) => x[k])]);
export const sameDish = (a: Parameters<typeof text>[0], b: Parameters<typeof text>[0]) => text(a) === text(b);
// Different meals already eaten, latest first, to register again without typing.
export function recents(rows: Meal[], limit = 8): Meal[] {
  const seen = new Set<string>();
  return rows
    .filter((x) => x.name && !seen.has(text(x)) && seen.add(text(x)))
    .slice(0, limit);
}

// Screens hold whole rows. The server refuses unknown fields, so only the dish goes to the queue.
const plain = ({ name, kind, portion, calories, proteinGrams, carbohydratesGrams, fatGrams }: Dish): Dish => ({
  name,
  kind,
  portion,
  calories,
  proteinGrams,
  carbohydratesGrams,
  fatGrams,
});

type Operation =
  | ({ action: "add"; id: string; consumedAt: string } & Dish)
  | ({ action: "edit"; id: string; consumedAt: string; at: string } & Dish)
  | ({ action: "favorite"; id: string } & Dish)
  | { action: "remove" | "unfavorite"; id: string };
export type Remote = { meals: Meal[]; favorites: Favorite[]; analysis: boolean };
type Range = { from: string; to: string };
type Book = {
  rows: Meal[];
  favorites: Favorite[];
  queue: { op: Operation; key: string; sent?: boolean }[];
  version: number;
  // Everything from this local day on was read from the account at least once.
  since?: string;
  // Day of the latest reading. A long absence leaves a gap, so older days are asked for again.
  seen?: string;
  // Older days opened one at a time.
  days: string[];
  analysis?: boolean;
};
const RECENT = 60;
const sorted = (rows: Meal[]) =>
  rows.sort((a, b) => b.consumedAt.localeCompare(a.consumedAt) || b.id.localeCompare(a.id));
export function mealStore(store: Pick<Training, "read" | "write">, owner: string, uuid: () => string) {
  const read = (): Book =>
    store.read<Book>("meals8") ?? { rows: [], favorites: [], queue: [], version: 0, days: [] };
  const save = (book: Book) => store.write("meals8", { ...book, version: book.version + 1 });
  const onDay = (day: string) => read().rows.filter((x) => dayOf(x.consumedAt) === day);
  const known = (day: string) => {
    const { since, days } = read();
    return (!!since && day >= since) || days.includes(day);
  };
  function add(input: Dish, consumedAt: string) {
    const dish = plain(input),
      book = read(),
      id = uuid();
    book.rows = sorted([...book.rows, { ...dish, id, consumedAt, source: "MANUAL", edited: false }]);
    book.queue.push({ key: uuid(), op: { action: "add", id, consumedAt, ...dish } });
    save(book);
    return id;
  }
  function edit(id: string, input: Dish, consumedAt: string) {
    const dish = plain(input),
      book = read(),
      row = book.rows.find((x) => x.id === id);
    if (!row) throw Error("Esta refeição não está mais no diário.");
    if (sameDish(row, dish) && row.consumedAt === consumedAt) return;
    // A request already sent may have been applied. Only what was never sent can be rewritten.
    const last = book.queue.findLast((j) => j.op.id === id);
    const fresh = last && !last.sent && last.op.action === "add";
    if (fresh) last.op = { action: "add", id, consumedAt, ...dish };
    else {
      const op: Operation = { action: "edit", id, consumedAt, at: new Date().toISOString(), ...dish };
      if (last && !last.sent) last.op = op;
      else book.queue.push({ key: uuid(), op });
    }
    book.rows = sorted(
      book.rows.map((x) => (x.id === id ? { ...x, ...dish, consumedAt, edited: x.edited || !fresh } : x)),
    );
    save(book);
  }
  function drop(book: Book, id: string, action: "remove" | "unfavorite") {
    const unsent = book.queue.some((j) => j.op.id === id && !j.sent && ["add", "favorite"].includes(j.op.action));
    book.queue = book.queue.filter((j) => j.op.id !== id || j.sent);
    if (!unsent) book.queue.push({ key: uuid(), op: { action, id } });
    save(book);
  }
  function remove(id: string) {
    const book = read();
    if (!book.rows.some((x) => x.id === id)) return;
    book.rows = book.rows.filter((x) => x.id !== id);
    drop(book, id, "remove");
  }
  // Marks the dish, or unmarks an equal one.
  function toggleFavorite(input: Dish) {
    const dish = plain(input),
      book = read(),
      old = book.favorites.find((x) => sameDish(x, dish));
    if (old) {
      book.favorites = book.favorites.filter((x) => x !== old);
      return drop(book, old.id, "unfavorite");
    }
    if (book.favorites.length >= 100) throw Error("Limite de 100 favoritas. Remova uma para salvar outra.");
    // An estimate was not typed here, so it goes through the same limits first.
    dishOf(draftOf(dish, localTime()));
    const id = uuid();
    book.favorites = [{ ...dish, id }, ...book.favorites];
    book.queue.push({ key: uuid(), op: { action: "favorite", id, ...dish } });
    save(book);
  }
  async function drain(
    send: (op: Operation & { owner: string }, key: string) => Promise<{ id: string; action: string }>,
  ) {
    for (let i = 0; i < 50; i++) {
      const first = read(),
        job = first.queue[0];
      if (!job) return;
      if (!job.sent) {
        job.sent = true;
        save(first);
      }
      const ack = await send({ ...job.op, owner }, job.key);
      if (ack.id !== job.op.id || ack.action !== job.op.action) throw Error("Confirmação inválida.");
      const book = read();
      if (book.queue[0]?.key !== job.key) return;
      book.queue.shift();
      save(book);
    }
  }
  // Reads the recent period, or a single older day. Local changes made meanwhile are never replaced.
  async function pull(load: (range: Range) => Promise<Remote>, day?: string, today = dayOf(new Date())) {
    const current = read();
    if (current.queue.length) return;
    const recent = shiftDay(today, -RECENT);
    if (day && day >= recent) return;
    const from = startOf(day ?? recent),
      // Two days ahead, in case another device was in a time zone where the date had already changed.
      to = startOf(shiftDay(day ?? today, day ? 1 : 2));
    const { meals, favorites, analysis } = await load({ from, to });
    if (read().version !== current.version) return;
    const kept = current.rows.filter((x) => x.consumedAt < from || x.consumedAt >= to);
    save({
      ...current,
      rows: sorted([...new Map([...kept, ...meals].map((x) => [x.id, x])).values()]),
      favorites,
      analysis,
      ...(day
        ? { days: [...new Set([...current.days, day])] }
        : { since: (current.seen ?? "") >= recent && current.since! < recent ? current.since : recent, seen: today }),
    });
  }
  return { read, onDay, known, add, edit, remove, toggleFavorite, drain, pull };
}
