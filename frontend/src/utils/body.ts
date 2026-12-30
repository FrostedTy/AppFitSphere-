import type { Training } from "./local";
import { consents, granted, type Consent } from "./consents.ts";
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
// Decisions share the queue with measurements: the server must receive them in the order they were made.
type Decision = { id: string; purpose: "body"; at: string } & (
  | { action: "accept"; version: number }
  | { action: "revoke"; erase: boolean }
);
type Operation = ({ action: "add" } & BodyRow) | { action: "remove"; id: string } | Decision;
type Book = {
  rows: BodyRow[];
  queue: { op: Operation; key: string; sent?: boolean }[];
  version: number;
  consent?: Consent | null;
  // The server refused a measurement. It waits here until the person authorizes or deletes it.
  refused?: boolean;
};
export const isDecision = (op: Operation): op is Decision => op.action === "accept" || op.action === "revoke";
const sorted = (rows: BodyRow[]) =>
  rows.sort((a, b) => b.measuredAt.localeCompare(a.measuredAt) || b.id.localeCompare(a.id));
export function bodyStore(store: Pick<Training, "read" | "write">, owner: string, uuid: () => string) {
  const read = (): Book => store.read<Book>("body6") ?? { rows: [], queue: [], version: 0 };
  const save = (book: Book) => store.write("body6", { ...book, version: book.version + 1 });
  function accept() {
    const book = read();
    if (granted("body", book.consent)) return;
    const at = new Date().toISOString(),
      { version } = consents.body;
    const job = { key: uuid(), op: { id: uuid(), purpose: "body" as const, at, action: "accept" as const, version } };
    // Goes ahead of measurements waiting for it, but never ahead of an earlier decision.
    const place = book.queue.findLastIndex((j) => isDecision(j.op)) + 1;
    book.queue.splice(place, 0, job);
    save({ ...book, consent: { version, at }, refused: false });
  }
  function revoke(erase: boolean) {
    const book = read();
    const at = new Date().toISOString();
    // What was sent but not confirmed stays queued, so the erasure reaches it too.
    if (erase) {
      book.rows = [];
      book.queue = book.queue.filter((j) => j.op.action !== "add" || j.sent);
    }
    book.queue.push({ key: uuid(), op: { id: uuid(), purpose: "body", at, action: "revoke", erase } });
    save({ ...book, consent: null });
  }
  function refuse(key: string) {
    const book = read();
    const job = book.queue.find((j) => j.key === key);
    if (!job) return;
    job.sent = false;
    const removal = book.queue.find((j) => j.op.action === "remove" && j.op.id === job.op.id);
    if (removal) book.queue = book.queue.filter((j) => j !== job && j !== removal);
    const decisions = book.queue.filter((j) => isDecision(j.op));
    book.queue = [...decisions, ...book.queue.filter((j) => !isDecision(j.op))];
    save(decisions.length ? book : { ...book, consent: null, refused: true });
  }
  function record(op: Exclude<Operation, Decision>) {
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
      if (!job || (first.refused && job.op.action === "add")) return;
      if (!job.sent) {
        job.sent = true;
        save(first);
      }
      let ack: { id: string; action: string };
      try {
        ack = await send({ ...job.op, owner }, job.key);
      } catch (e) {
        if (job.op.action !== "add" || (e as { code?: string }).code !== "CONSENT_REQUIRED") throw e;
        refuse(job.key);
        continue;
      }
      if (ack.id !== job.op.id || ack.action !== job.op.action) throw Error("Confirmação inválida.");
      const book = read();
      if (book.queue[0]?.key !== job.key) return;
      book.queue.shift();
      save(book);
    }
  }
  async function pull(load: () => Promise<BodyRow[]>, loadConsent?: () => Promise<Consent | null>) {
    const current = read();
    if (current.queue.length) return;
    const rows = await load();
    const consent = loadConsent ? await loadConsent() : current.consent;
    if (read().version === current.version)
      save({ ...current, consent, refused: false, rows: sorted([...new Map(rows.map((x) => [x.id, x])).values()]) });
  }
  return { read, record, accept, revoke, drain, pull };
}
