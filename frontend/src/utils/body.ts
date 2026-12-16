import type { Training } from "./local";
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
type Operation = ({ action: "add" } & BodyRow) | { action: "remove"; id: string };
type Book = { rows: BodyRow[]; queue: { op: Operation; key: string; sent?: boolean }[]; version: number };
const sorted = (rows: BodyRow[]) =>
  rows.sort((a, b) => b.measuredAt.localeCompare(a.measuredAt) || b.id.localeCompare(a.id));
export function bodyStore(store: Pick<Training, "read" | "write">, owner: string, uuid: () => string) {
  const read = (): Book => store.read<Book>("body6") ?? { rows: [], queue: [], version: 0 };
  const save = (book: Book) => store.write("body6", { ...book, version: book.version + 1 });
  function record(op: Operation) {
    const book = read();
    if (op.action === "add") {
      const { action, ...row } = op;
      if (book.rows.some((r) => r.id === row.id || r.measuredAt === row.measuredAt))
        throw Error("Já existe um registro neste horário. Confira antes de salvar.");
      book.rows = sorted([...book.rows, row]);
    } else {
      if (!book.rows.some((x) => x.id === op.id)) throw Error("Registro indisponível.");
      book.rows = book.rows.filter((x) => x.id !== op.id);
      const unsent = book.queue.findIndex((j) => j.op.action === "add" && j.op.id === op.id && !j.sent);
      if (unsent !== -1) {
        book.queue.splice(unsent, 1);
        save(book);
        return;
      }
    }
    book.queue.push({ key: uuid(), op });
    save(book);
  }
  async function drain(
    send: (op: Operation & { owner: string }, key: string) => Promise<{ id: string; action: string }>,
  ) {
    for (let i = 0; i < 25; i++) {
      const first = read();
      const job = first.queue[0];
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
  async function pull(load: () => Promise<BodyRow[]>) {
    const current = read();
    if (current.queue.length) return;
    const rows = await load();
    if (read().version === current.version)
      save({ ...current, rows: sorted([...new Map(rows.map((x) => [x.id, x])).values()]) });
  }
  return { read, record, drain, pull };
}
