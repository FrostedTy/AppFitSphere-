import type { Training } from "./local";
import { consentedStore } from "./consented.ts";
import { granted } from "./consents.ts";
import { dayOf, shiftDay } from "./meals.ts";

// Written for this app, not a validated questionnaire. The questions point in different directions,
// so they are never added up into a score.
export const questions = {
  energy: {
    label: "Disposição",
    ask: "Como está sua disposição?",
    options: ["Muito baixa", "Baixa", "Média", "Alta", "Muito alta"],
  },
  fatigue: {
    label: "Cansaço",
    ask: "Quanto cansaço você sente?",
    options: ["Nenhum", "Pouco", "Moderado", "Bastante", "Muito"],
  },
  stress: {
    label: "Estresse",
    ask: "Quanto estresse você sente?",
    options: ["Nenhum", "Pouco", "Moderado", "Bastante", "Muito"],
  },
  recovery: {
    label: "Recuperação",
    ask: "Quão recuperado você se sente do último treino?",
    options: ["Nada", "Pouco", "Mais ou menos", "Quase totalmente", "Totalmente"],
  },
};
export type Question = keyof typeof questions;
export const questionKeys = Object.keys(questions) as Question[];
// null means "not answered". It is never shown as a value.
export type CheckIn = Record<Question, number | null> & { id: string; day: string };
type Answers = Partial<Record<Question, { value: number | null; at: string }>>;
type Write = { action: "add" | "edit"; id: string; day: string; salt: string; answers: Answers };

/** Memory fails, so only today and the day before can be answered. */
export const openDays = (now = new Date()) => {
  const today = dayOf(now);
  return [today, shiftDay(today, -1)];
};
export const summary = (row: CheckIn) =>
  questionKeys
    .flatMap((k) => (row[k] === null ? [] : [questions[k].label + ": " + questions[k].options[row[k] - 1]?.toLowerCase()]))
    .join(" · ");
/** The last days, even those without a check-in, then every older one. */
export function checkInDays(rows: CheckIn[], now = new Date(), recent = 7) {
  const today = dayOf(now),
    days = new Map<string, CheckIn | null>();
  for (let i = 0; i < recent; i++) days.set(shiftDay(today, -i), null);
  for (const x of rows) days.set(x.day, x);
  return [...days].sort(([a], [b]) => b.localeCompare(a)).map(([day, row]) => ({ day, row }));
}

export function checkInStore(store: Pick<Training, "read" | "write">, owner: string, uuid: () => string) {
  const { read, save, remove, ...shared } = consentedStore<CheckIn, Write>(store, {
    name: "checkin9",
    purpose: "check_in",
    owner,
    uuid,
    sorted: (rows) => rows.sort((a, b) => b.day.localeCompare(a.day)),
  });
  const on = (day: string) => read().rows.find((x) => x.day === day);
  function erase(day: string) {
    const row = on(day);
    // The day goes along because another device may have created the account's record for it.
    if (row) remove(row.id, { day, at: new Date().toISOString(), salt: uuid() });
  }
  function answer(day: string, key: Question, value: number | null, now = new Date()) {
    const book = read(),
      old = book.rows.find((x) => x.day === day);
    if (!granted("check_in", book.consent)) throw Error("Autorize o check-in antes de responder.");
    if (!openDays(now).includes(day)) throw Error("Só dá para responder sobre hoje ou ontem.");
    if ((old?.[key] ?? null) === value) return;
    const row: CheckIn = {
      ...(old ?? { id: uuid(), day, energy: null, fatigue: null, stress: null, recovery: null }),
      [key]: value,
    };
    // Without any answer left there is no check-in.
    if (questionKeys.every((k) => row[k] === null)) return erase(day);
    const change: Answers = { [key]: { value, at: now.toISOString() } };
    // Each answer keeps its own time, so joining requests does not make an older one look recent.
    const last = book.queue.findLast((j) => j.op.id === row.id);
    if (last && !last.sent && "answers" in last.op)
      last.op = { ...last.op, salt: uuid(), answers: { ...last.op.answers, ...change } };
    else
      book.queue.push({
        key: uuid(),
        op: { action: old ? "edit" : "add", id: row.id, day, salt: uuid(), answers: change },
      });
    book.rows = [row, ...book.rows.filter((x) => x !== old)].sort((a, b) => b.day.localeCompare(a.day));
    save(book);
  }
  // Closing the card on the home screen lasts until the next day, only on this device.
  const hidden = (now = new Date()) => store.read<string>("checkin-hidden") === dayOf(now);
  const hide = (now = new Date()) => store.write("checkin-hidden", dayOf(now));
  return { ...shared, read, on, answer, remove: erase, hidden, hide };
}
