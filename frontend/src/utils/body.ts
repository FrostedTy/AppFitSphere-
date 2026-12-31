import type { Training } from "./local";
import { consentedStore, type Removal } from "./consented.ts";
export const measures = {
  weightKg: "Peso",
  waist: "Cintura",
  abdomen: "Abdômen",
  chest: "Peitoral",
  hips: "Quadril",
  armR: "Braço direito",
  armL: "Braço esquerdo",
  forearmR: "Antebraço direito",
  forearmL: "Antebraço esquerdo",
  thighR: "Coxa direita",
  thighL: "Coxa esquerda",
  calfR: "Panturrilha direita",
  calfL: "Panturrilha esquerda",
  shoulders: "Ombros",
  neck: "Pescoço",
};
export type Metric = keyof typeof measures;
export type BodyRow = {
  id: string;
  measuredAt: string;
  weightKg: number | null;
  measurements: Partial<Record<Exclude<Metric, "weightKg">, number>>;
  notes: string | null;
};
export const keys = Object.keys(measures) as Metric[];
export const unit = (k: Metric) => (k === "weightKg" ? "kg" : "cm");
export const reading = (x: BodyRow, k: Metric) => (k === "weightKg" ? x.weightKg : x.measurements[k]);
const pad = (n: number) => String(n).padStart(2, "0");
export const localTime = (d = new Date()) =>
  [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-") +
  " " +
  pad(d.getHours()) +
  ":" +
  pad(d.getMinutes());
export function instant(v: string) {
  const d = new Date(v.replace(" ", "T"));
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(v) || localTime(d) !== v || +d > Date.now())
    throw Error("Confira data e horário local. Use AAAA-MM-DD HH:MM até agora.");
  return d.toISOString();
}
export function measurement(
  id: string,
  date: string,
  values: Partial<Record<Metric, string>>,
  notes: string,
): BodyRow {
  const row: BodyRow = {
    id,
    measuredAt: instant(date),
    measurements: {},
    weightKg: null,
    notes: notes.trim() || null,
  };
  if (notes.length > 500) throw Error("Limite de 500 caracteres.");
  for (const k of keys) {
    const raw = values[k]?.trim().replace(",", ".");
    if (!raw) continue;
    const n = Number(raw),
      weight = k === "weightKg",
      low = weight ? 20 : 1,
      high = weight ? 500 : 400;
    if (!/^\d+(\.\d{1,2})?$/.test(raw) || n < low || n > high)
      throw Error(
        measures[k] + " deve estar entre " + low + " e " + high + " " + unit(k) + ", com até duas casas.",
      );
    if (k === "weightKg") row.weightKg = n;
    else row.measurements[k] = n;
  }
  if (row.weightKg == null && !Object.keys(row.measurements).length)
    throw Error("Preencha ao menos uma medida.");
  return row;
}
// Quick entry on the home screen: weight only, at this exact moment.
export function weighNow(id: string, weight: string): BodyRow {
  if (!weight.trim()) throw Error("Informe seu peso.");
  return { ...measurement(id, localTime(), { weightKg: weight }, ""), measuredAt: new Date().toISOString() };
}
export type Weighing = Pick<BodyRow, "id" | "measuredAt"> & { weightKg: number };
// Rows are kept newest first. The chart reads the latest ones in chronological order.
export const weighings = (rows: BodyRow[], limit = 30): Weighing[] =>
  rows
    .flatMap(({ id, measuredAt, weightKg }) => (weightKg == null ? [] : [{ id, measuredAt, weightKg }]))
    .slice(0, limit)
    .reverse();
// Bodies queued by earlier versions have no salt and are still sent as they were.
type Add = { action: "add"; salt?: string } & BodyRow;
const sorted = (rows: BodyRow[]) =>
  rows.sort((a, b) => b.measuredAt.localeCompare(a.measuredAt) || b.id.localeCompare(a.id));
export function bodyStore(store: Pick<Training, "read" | "write">, owner: string, uuid: () => string) {
  const { read, save, remove, ...shared } = consentedStore<BodyRow, Add>(store, {
    name: "body6",
    purpose: "body",
    owner,
    uuid,
    sorted,
  });
  function record(op: Add | Removal) {
    if (op.action === "remove") return remove(op.id);
    const book = read(),
      { action, salt, ...row } = op;
    if (book.rows.some((r) => r.id === row.id || r.measuredAt === row.measuredAt))
      throw Error("Já existe um registro neste horário. Confira antes de salvar.");
    book.rows = sorted([...book.rows, row]);
    // The server keeps a summary of each request. The salt, never stored there, stops anyone from guessing the values.
    book.queue.push({ key: uuid(), op: { ...row, action, salt: uuid() } });
    save(book);
  }
  return { ...shared, read, record };
}
