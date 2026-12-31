import type { Training } from "./local";
import { consentedStore } from "./consented.ts";
import { granted } from "./consents.ts";

export const qualities = ["Muito ruim", "Ruim", "Regular", "Boa", "Muito boa"];
export type Sleep = {
  sleptAt: string;
  wokeAt: string;
  // Minutes from UTC where the person was, so the hours stay the same after a trip.
  sleptOffset: number;
  wokeOffset: number;
  // null means "not informed". It is never shown as zero.
  awakeMinutes: number | null;
  quality: number | null;
};
export type SleepRow = Sleep & { id: string; source: string };
type Write = Sleep & { id: string; salt: string } & ({ action: "add" } | { action: "edit"; at: string });

const wall = (at: string | number, offset: number) =>
  new Date(new Date(at).getTime() + offset * 60000).toISOString().slice(0, 16).replace("T", " ");
const offsetOf = (at: string | number) => -new Date(at).getTimezoneOffset();
/** The record belongs to the day the person woke up. */
export const wokeDay = (x: Sleep) => wall(x.wokeAt, x.wokeOffset).slice(0, 10);
export const hours = (x: Sleep) =>
  wall(x.sleptAt, x.sleptOffset).slice(11) + " às " + wall(x.wokeAt, x.wokeOffset).slice(11);
export const minutes = (x: Sleep) =>
  Math.round((Date.parse(x.wokeAt) - Date.parse(x.sleptAt)) / 60000) - (x.awakeMinutes ?? 0);
export const lasted = (total: number) =>
  [total >= 60 && Math.floor(total / 60) + " h", (total % 60 || !total) && (total % 60) + " min"].filter(Boolean).join(" ");
// Above this, the app asks before saving. It is more often a typing mistake.
export const isLong = (x: Sleep) => Date.parse(x.wokeAt) - Date.parse(x.sleptAt) > 16 * 3600000;

export type SleepDraft = { date: string; slept: string; woke: string; awake: string; quality: number | null };
const showDay = (day: string) => day.split("-").reverse().join("/");
export function sleepDraft(row?: SleepRow, now = Date.now()): SleepDraft {
  if (!row) return { date: showDay(wall(now, offsetOf(now)).slice(0, 10)), slept: "", woke: "", awake: "", quality: null };
  const [day, woke] = wall(row.wokeAt, row.wokeOffset).split(" ");
  return {
    date: showDay(day),
    woke,
    slept: wall(row.sleptAt, row.sleptOffset).slice(11),
    awake: row.awakeMinutes === null ? "" : String(row.awakeMinutes),
    quality: row.quality,
  };
}
// Numeric keyboards have no colon, so "2300" and "23.00" are accepted too.
function clock(raw: string, label: string) {
  const [, h, m] = /^(\d{1,2})[:h.,]?(\d\d)$/.exec(raw.trim()) ?? [];
  if (!h || Number(h) > 23 || Number(m) > 59) throw Error(label + ": use um horário como 23:00.");
  return h.padStart(2, "0") + ":" + m;
}
function moment(day: string, time: string, offset?: number) {
  const at = Date.parse(day + "T" + time + (offset === undefined ? "" : "Z")) - (offset ?? 0) * 60000,
    used = offset ?? offsetOf(at);
  if (!Number.isFinite(at) || wall(at, used) !== day + " " + time) throw Error("Confira a data e os horários.");
  return { at, offset: used };
}
/** The same limits as the server. A value it refused would block everything queued after it. */
export function sleepOf(draft: SleepDraft, row?: SleepRow, now = Date.now()): Sleep {
  const day = draft.date.trim().split("/").reverse().join("-");
  if (!/^2\d{3}-\d\d-\d\d$/.test(day)) throw Error("Confira a data em que você acordou. Use DD/MM/AAAA.");
  const slept = clock(draft.slept, "Dormiu"),
    woke = clock(draft.woke, "Acordou");
  if (slept === woke) throw Error("Os dois horários são iguais. Confira antes de salvar.");
  // A record made in another time zone keeps being read and corrected in that one.
  const away = !!row && (offsetOf(row.sleptAt) !== row.sleptOffset || offsetOf(row.wokeAt) !== row.wokeOffset);
  const end = moment(day, woke, away ? row.wokeOffset : undefined);
  const eve = new Date(Date.parse(day + "T00:00Z") - 86400000).toISOString().slice(0, 10);
  const start = moment(slept < woke ? day : eve, slept, away ? row.sleptOffset : undefined);
  if (end.at > now) throw Error("O horário em que você acordou ainda não chegou.");
  const total = (end.at - start.at) / 60000;
  if (total <= 0 || total > 1440) throw Error("Confira a data e os horários.");
  const text = draft.awake.trim();
  if (text && (!/^\d{1,4}$/.test(text) || Number(text) >= total))
    throw Error("Tempo acordado: use minutos inteiros, menos que o período todo.");
  return {
    sleptAt: new Date(start.at).toISOString(),
    wokeAt: new Date(end.at).toISOString(),
    sleptOffset: start.offset,
    wokeOffset: end.offset,
    awakeMinutes: text ? Number(text) : null,
    quality: draft.quality,
  };
}

const overlap = (a: Sleep, b: Sleep) =>
  Date.parse(a.sleptAt) < Date.parse(b.wokeAt) && Date.parse(b.sleptAt) < Date.parse(a.wokeAt);
/** Two devices without a connection may have saved the same night. The person chooses, the app never deletes. */
export const conflicts = (rows: SleepRow[]) =>
  rows.flatMap((a, i) => rows.slice(i + 1).flatMap((b) => (overlap(a, b) ? [[a, b] as const] : [])));

export type SleepDay = { day: string; rows: SleepRow[]; total: number | null };
/** The last days, even those without a record, then every older day with one. */
export function sleepDays(rows: SleepRow[], now = Date.now(), recent = 7): SleepDay[] {
  const days = new Map<string, SleepRow[]>();
  const today = Date.parse(wall(now, offsetOf(now)).slice(0, 10) + "T00:00Z");
  for (let i = 0; i < recent; i++) days.set(new Date(today - i * 86400000).toISOString().slice(0, 10), []);
  for (const x of rows) days.set(wokeDay(x), [...(days.get(wokeDay(x)) ?? []), x]);
  const doubtful = new Set(conflicts(rows).flat());
  return [...days]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([day, list]) => ({
      day,
      rows: list,
      total: list.length && !list.some((x) => doubtful.has(x)) ? list.reduce((sum, x) => sum + minutes(x), 0) : null,
    }));
}

const sorted = (rows: SleepRow[]) => rows.sort((a, b) => b.wokeAt.localeCompare(a.wokeAt) || b.id.localeCompare(a.id));
export function sleepStore(store: Pick<Training, "read" | "write">, owner: string, uuid: () => string) {
  const { read, save, ...shared } = consentedStore<SleepRow, Write>(store, {
    name: "sleep9",
    purpose: "sleep",
    owner,
    uuid,
    sorted,
  });
  /** Creates a record, or corrects the one with this id. */
  function record(sleep: Sleep, id?: string) {
    const book = read(),
      old = book.rows.find((x) => x.id === id);
    if (!granted("sleep", book.consent)) throw Error("Autorize o registro do sono antes de salvar.");
    if (id && !old) throw Error("Este registro não está mais no aparelho.");
    const clash = book.rows.find((x) => x !== old && overlap(x, sleep));
    if (clash)
      throw Error("Este horário se sobrepõe a outro registro: " + showDay(wokeDay(clash)) + ", das " + hours(clash) + ".");
    const row = { source: "MANUAL", ...old, ...sleep, id: id ?? uuid() };
    // The server keeps a summary of each request. The salt, never stored there, stops anyone from guessing the answers.
    const base = { ...sleep, id: row.id, salt: uuid() };
    // A request already sent may have been applied. Only what was never sent can be rewritten.
    const last = book.queue.findLast((j) => j.op.id === id);
    const op: Write =
      old && !(last && !last.sent && last.op.action === "add")
        ? { ...base, action: "edit", at: new Date().toISOString() }
        : { ...base, action: "add" };
    if (last && !last.sent) last.op = op;
    else book.queue.push({ key: uuid(), op });
    book.rows = sorted([...book.rows.filter((x) => x !== old), row]);
    save(book);
  }
  return { ...shared, read, record };
}
