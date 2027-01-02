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
/** Values the app looked up, with the credit each source asks for. */
export const lookedUp = {
  TACO: "Tabela TACO",
  OPEN_FOOD_FACTS: "Embalagem, por Open Food Facts",
  MIXED: "Tabela TACO e Open Food Facts",
};
/** Estimated by the AI from a description or a photo. */
export const isEstimate = (source: string): source is "TEXT" | "IMAGE" => source === "TEXT" || source === "IMAGE";
export const origin = ({ source, edited }: Pick<Meal, "source" | "edited">) =>
  source === "MANUAL"
    ? "Manual"
    : source in lookedUp
      ? lookedUp[source as keyof typeof lookedUp]
      : isEstimate(source)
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
  if (+at > now) throw Error("O horário ainda não chegou. Registre depois.");
  return at.toISOString();
}
export type Water = { id: string; ml: number; consumedAt: string };
export const goalLabels = { ...macros, water: { label: "Água", unit: "ml", max: 20000 } };
export type Goal = keyof typeof goalLabels;
export const goalKeys = Object.keys(goalLabels) as Goal[];
// null means "no goal". The app never fills one in.
export type Goals = Record<Goal, number | null>;
export type GoalsDraft = Record<Goal, string>;
export const goalsDraft = (goals: Goals) =>
  Object.fromEntries(goalKeys.map((k) => [k, typed(goals[k])])) as GoalsDraft;
export function goalsOf(draft: GoalsDraft): Goals {
  const one = (key: Goal) => {
    const text = draft[key].trim().replace(",", ".");
    if (!text) return null;
    const { label, max, unit } = goalLabels[key],
      whole = unit !== "g";
    if (!(whole ? /^\d+$/ : /^\d+(\.\d{1,2})?$/).test(text) || Number(text) > max || Number(text) <= 0)
      throw Error(
        label + ": use um número maior que zero, até " + max + " " + unit +
          (whole ? ", sem casas decimais." : ", com até duas casas.") + " Deixe em branco para não ter meta.",
      );
    return Number(text);
  };
  return Object.fromEntries(goalKeys.map((k) => [k, one(k)])) as Goals;
}
/** The limit comes from the server and is empty until a dietitian decides it. The app never shows it. */
export const isLowGoal = (calories: number | null | undefined, limit: number | null | undefined) =>
  !!calories && !!limit && calories < limit;
export const lowGoalNotice =
  "Essa meta é baixa para a maioria dos adultos. Se foi um engano, corrija. Se um profissional indicou esse valor, siga " +
  "a orientação dele. Se não, vale conversar com um nutricionista ou médico antes de usar essa meta.";
/** Whether saving this draft needs a second tap. Only a new calorie goal asks for it. */
export function asksAboutGoal(draft: GoalsDraft, saved: Goals, limit: number | null | undefined) {
  const text = draft.calories.trim(),
    calories = /^\d+$/.test(text) ? Number(text) : null;
  return calories !== saved.calories && isLowGoal(calories, limit);
}
export function volumeOf(raw: string) {
  const text = raw.trim();
  if (!/^\d+$/.test(text) || Number(text) < 1 || Number(text) > 10000)
    throw Error("Use um volume entre 1 e 10000 ml, sem casas decimais.");
  return Number(text);
}
// Only compares what the person typed. Fiber, alcohol and rounding explain small differences.
export function mismatch(x: Record<Macro, number | null>): number | null {
  const { calories, proteinGrams: p, carbohydratesGrams: c, fatGrams: f } = x;
  if (calories === null || p === null || c === null || f === null) return null;
  const expected = Math.round(p * 4 + c * 4 + f * 9);
  return Math.abs(expected - calories) > Math.max(50, calories * 0.2) ? expected : null;
}
export type Total = { sum: number | null; missing: number };
export function totals(rows: Record<Macro, number | null>[]): Record<Macro, Total> {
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
/** A meal changed after the mark may leave it wrong. Only the person decides. */
export function completeNote(complete: string[] | undefined, days: string[]) {
  const list = [...new Set(days)].filter((x) => complete?.includes(x)).map(showDay);
  return list.length ? " Você marcou " + list.join(" e ") + " como completo. Confira se a marca ainda está certa." : "";
}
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

// Where the values come from. Estimates are saved only after the person reviews them.
export type Source = "MANUAL" | keyof typeof lookedUp | "TEXT" | "IMAGE";
type Operation =
  // "at" tells when the person changed an estimate before saving it.
  | ({ action: "add"; id: string; consumedAt: string; source?: Source; at?: string } & Dish)
  | ({ action: "edit"; id: string; consumedAt: string; at: string; source?: Source } & Dish)
  | ({ action: "favorite"; id: string } & Dish)
  | { action: "drink"; id: string; ml: number; consumedAt: string }
  | ({ action: "goals"; id: string; at: string } & Goals)
  // "salt" only keeps the words from being guessed in the receipt of the server.
  | { action: "avoid"; id: string; salt: string; words: string[]; at: string }
  | { action: "day"; id: string; day: string; complete: boolean; at: string }
  | { action: "remove" | "unfavorite" | "undrink"; id: string };
export type Remote = {
  meals: Meal[];
  favorites: Favorite[];
  water: Water[];
  goals: Goals;
  analysis: boolean;
  barcode?: boolean;
  goalsAt?: string | null;
  // Absent in servers that do not know complete days yet.
  completeDays?: string[];
  avoid?: string[];
  // Whether this account sees the calorie adjustment.
  adjust?: boolean;
  lowGoal?: number | null;
};
type Range = { from: string; to: string };
type Book = {
  rows: Meal[];
  favorites: Favorite[];
  // Absent in copies saved before water and goals existed, until the account is read again.
  water?: Water[];
  goals?: Goals;
  goalsAt?: string | null;
  // Days where the person registered everything. Absent until a server that knows them answers, and then hidden:
  // an older one would refuse the mark and hold the queue.
  completeDays?: string[];
  // Words to leave out of the meal ideas. Absent for the same reason.
  avoid?: string[];
  queue: { op: Operation; key: string; sent?: boolean }[];
  version: number;
  // Everything from this local day on was read from the account at least once.
  since?: string;
  // Day of the latest reading. A long absence leaves a gap, so older days are asked for again.
  seen?: string;
  // Older days opened one at a time.
  days: string[];
  analysis?: boolean;
  barcode?: boolean;
  adjust?: boolean;
  lowGoal?: number | null;
};
const RECENT = 60;
const sorted = <T extends { id: string; consumedAt: string }>(rows: T[]) =>
  rows.sort((a, b) => b.consumedAt.localeCompare(a.consumedAt) || b.id.localeCompare(a.id));
export function mealStore(store: Pick<Training, "read" | "write">, owner: string, uuid: () => string) {
  const read = (): Book =>
    store.read<Book>("meals8") ?? { rows: [], favorites: [], queue: [], version: 0, days: [] };
  const save = (book: Book) => store.write("meals8", { ...book, version: book.version + 1 });
  const onDay = (day: string) => read().rows.filter((x) => dayOf(x.consumedAt) === day);
  const waterOn = (day: string) => (read().water ?? []).filter((x) => dayOf(x.consumedAt) === day);
  const known = (day: string) => {
    const { since, days } = read();
    return (!!since && day >= since) || days.includes(day);
  };
  function add(input: Dish, consumedAt: string, source: Source = "MANUAL", adjusted = false) {
    const dish = plain(input),
      book = read(),
      id = uuid();
    book.rows = sorted([...book.rows, { ...dish, id, consumedAt, source, edited: adjusted }]);
    book.queue.push({
      key: uuid(),
      op: { action: "add", id, consumedAt, source, ...(adjusted && { at: new Date().toISOString() }), ...dish },
    });
    save(book);
    return id;
  }
  // Without a source, the one already recorded is kept.
  function edit(id: string, input: Dish, consumedAt: string, source?: Source) {
    const dish = plain(input),
      book = read(),
      row = book.rows.find((x) => x.id === id);
    if (!row) throw Error("Esta refeição não está mais no diário.");
    if (sameDish(row, dish) && row.consumedAt === consumedAt) return;
    // A request already sent may have been applied. Only what was never sent can be rewritten.
    const last = book.queue.findLast((j) => j.op.id === id);
    const fresh = last && !last.sent && last.op.action === "add" ? last.op : null,
      estimate = isEstimate(source ?? row.source);
    if (fresh)
      Object.assign(fresh, dish, { consumedAt }, source && { source }, estimate && { at: new Date().toISOString() });
    else {
      const op: Operation = { action: "edit", id, consumedAt, at: new Date().toISOString(), ...(source && { source }), ...dish };
      if (last && !last.sent) last.op = op;
      else book.queue.push({ key: uuid(), op });
    }
    book.rows = sorted(
      book.rows.map((x) => (x.id === id ? { ...x, ...dish, consumedAt, source: source ?? x.source, edited: x.edited || !fresh || estimate } : x)),
    );
    save(book);
  }
  function drop(book: Book, id: string, action: "remove" | "unfavorite" | "undrink") {
    const unsent = book.queue.some((j) => j.op.id === id && !j.sent && ["add", "favorite", "drink"].includes(j.op.action));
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
  function drink(ml: number, consumedAt: string) {
    const book = read(),
      id = uuid();
    book.water = sorted([...(book.water ?? []), { id, ml, consumedAt }]);
    book.queue.push({ key: uuid(), op: { action: "drink", id, ml, consumedAt } });
    save(book);
  }
  function undrink(id: string) {
    const book = read();
    if (!book.water?.some((x) => x.id === id)) return;
    book.water = book.water.filter((x) => x.id !== id);
    drop(book, id, "undrink");
  }
  // A record already sent is replaced by a new one, in a single local write.
  function correctWater(id: string, ml: number, consumedAt: string) {
    const book = read(),
      row = book.water?.find((x) => x.id === id);
    if (!row) throw Error("Este registro não está mais no diário.");
    if (row.ml === ml && row.consumedAt === consumedAt) return;
    const job = book.queue.find((j) => j.op.id === id && !j.sent && j.op.action === "drink");
    const next = { id: job ? id : uuid(), ml, consumedAt };
    if (job) job.op = { action: "drink", ...next };
    else
      book.queue.push(
        { key: uuid(), op: { action: "undrink", id } },
        { key: uuid(), op: { action: "drink", ...next } },
      );
    book.water = sorted(book.water!.map((x) => (x.id === id ? next : x)));
    save(book);
  }
  function setGoals(goals: Goals) {
    const book = read();
    if (book.goals && goalKeys.every((k) => book.goals![k] === goals[k])) return;
    const at = new Date().toISOString();
    book.goals = goals;
    book.goalsAt = at;
    // Only the latest decision matters, except for a request that may have been applied already.
    book.queue = book.queue.filter((j) => j.sent || j.op.action !== "goals");
    book.queue.push({ key: uuid(), op: { action: "goals", id: uuid(), at, ...goals } });
    save(book);
  }
  function setAvoid(words: string[]) {
    const book = read();
    if (!book.avoid) throw Error("Conecte-se uma vez para guardar palavras a evitar.");
    if (JSON.stringify(book.avoid) === JSON.stringify(words)) return;
    book.avoid = words;
    // As with the goals, only the latest decision matters.
    book.queue = book.queue.filter((j) => j.sent || j.op.action !== "avoid");
    book.queue.push({
      key: uuid(),
      op: { action: "avoid", id: uuid(), salt: uuid(), at: new Date().toISOString(), words },
    });
    save(book);
  }
  /** Only the person says that everything eaten that day is in the diary. */
  function markDay(day: string, complete: boolean) {
    const book = read();
    if (!book.completeDays) throw Error("Conecte-se uma vez para marcar dias completos.");
    if (book.completeDays.includes(day) === complete) return;
    book.completeDays = complete ? [...book.completeDays, day].sort() : book.completeDays.filter((x) => x !== day);
    // Changing one's mind before sending leaves the account as it was.
    const rest = book.queue.filter((j) => j.sent || j.op.action !== "day" || j.op.day !== day);
    if (rest.length === book.queue.length)
      rest.push({ key: uuid(), op: { action: "day", id: uuid(), day, complete, at: new Date().toISOString() } });
    book.queue = rest;
    save(book);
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
      let ack: { id: string; action: string };
      try {
        ack = await send({ ...job.op, owner }, job.key);
      } catch (e) {
        // Refused as invalid, so it was never applied: correcting or deleting the meal may rewrite the request.
        const latest = read();
        if ((e as { status?: number }).status === 400 && latest.queue[0]?.key === job.key) {
          latest.queue[0].sent = false;
          save(latest);
        }
        throw e;
      }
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
    const { meals, favorites, water, goals, analysis, barcode, goalsAt, completeDays, avoid, adjust, lowGoal } =
      await load({ from, to });
    if (read().version !== current.version) return;
    const merge = <T extends { id: string; consumedAt: string }>(old: T[], fresh: T[]) => {
      const kept = old.filter((x) => x.consumedAt < from || x.consumedAt >= to);
      return sorted([...new Map([...kept, ...fresh].map((x) => [x.id, x])).values()]);
    };
    const until = shiftDay(day ?? today, day ? 1 : 2),
      asked = (x: string) => x >= (day ?? recent) && x < until;
    save({
      ...current,
      goalsAt,
      avoid,
      // The server also sends neighbouring days. Only the days asked for are replaced.
      completeDays: completeDays && [
        ...(current.completeDays ?? []).filter((x) => !asked(x)),
        ...completeDays.filter(asked),
      ].sort(),
      rows: merge(current.rows, meals),
      water: merge(current.water ?? [], water),
      goals,
      favorites,
      analysis,
      barcode,
      adjust,
      lowGoal,
      ...(day
        ? { days: [...new Set([...current.days, day])] }
        : { since: (current.seen ?? "") >= recent && current.since! < recent ? current.since : recent, seen: today }),
    });
  }
  return {
    read, onDay, waterOn, known, add, edit, remove, drink, undrink, correctWater, setGoals, setAvoid, markDay, toggleFavorite, drain, pull,
  };
}
