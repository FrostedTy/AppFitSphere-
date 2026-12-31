import type { Training } from "./local";
import { consents, granted, type Consent, type Purpose } from "./consents.ts";

// Health records kept offline under an authorization. Decisions share the queue with the records:
// the server must receive them in the order they were made.
export type Decision = { id: string; purpose: Purpose; at: string } & (
  | { action: "accept"; version: number }
  | { action: "revoke"; erase: boolean }
);
export type Removal = { action: "remove"; id: string } & Extra;
// What some records send along when they are deleted.
type Extra = { day?: string; at?: string; salt?: string };
export type Write = { id: string; action: "add" | "edit" };
export type Operation<W extends Write> = W | Removal | Decision;
export type Job<W extends Write> = { op: Operation<W>; key: string; sent?: boolean };
export type Book<R, W extends Write> = {
  rows: R[];
  queue: Job<W>[];
  version: number;
  consent?: Consent | null;
  // The server refused a record. It waits here until the person authorizes or deletes it.
  refused?: boolean;
};
export const isDecision = (op: { action: string }): op is Decision => op.action === "accept" || op.action === "revoke";
const isWrite = (op: { action: string }) => op.action === "add" || op.action === "edit";

export function consentedStore<R extends { id: string }, W extends Write>(
  store: Pick<Training, "read" | "write">,
  { name, purpose, owner, uuid, sorted }: {
    name: string;
    purpose: Purpose;
    owner: string;
    uuid: () => string;
    sorted: (rows: R[]) => R[];
  },
) {
  const read = (): Book<R, W> => store.read<Book<R, W>>(name) ?? { rows: [], queue: [], version: 0 };
  const save = (book: Book<R, W>) => store.write(name, { ...book, version: book.version + 1 });
  function accept() {
    const book = read();
    if (granted(purpose, book.consent)) return;
    const at = new Date().toISOString(),
      { version } = consents[purpose];
    const job = { key: uuid(), op: { id: uuid(), purpose, at, action: "accept" as const, version } };
    // Goes ahead of records waiting for it, but never ahead of an earlier decision.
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
      book.queue = book.queue.filter((j) => !isWrite(j.op) || j.sent);
    }
    book.queue.push({ key: uuid(), op: { id: uuid(), purpose, at, action: "revoke", erase } });
    save({ ...book, consent: null });
  }
  function remove(id: string, extra: Extra = {}) {
    const book = read();
    if (!book.rows.some((x) => x.id === id)) throw Error("Registro indisponível.");
    book.rows = book.rows.filter((x) => x.id !== id);
    const unsent = book.queue.some((j) => j.op.id === id && j.op.action === "add" && !j.sent);
    book.queue = book.queue.filter((j) => j.op.id !== id || j.sent);
    if (!unsent) book.queue.push({ key: uuid(), op: { ...extra, action: "remove", id } });
    save(book);
  }
  function refuse(key: string) {
    const book = read();
    const job = book.queue.find((j) => j.key === key);
    if (!job) return;
    job.sent = false;
    const { id, action } = job.op;
    // Deleted meanwhile: a refused creation leaves nothing to delete, a refused correction does.
    if (book.queue.some((j) => j.op.action === "remove" && j.op.id === id))
      book.queue = book.queue.filter((j) => j.op.id !== id || (action === "edit" && j.op.action === "remove"));
    const decisions = book.queue.filter((j) => isDecision(j.op));
    book.queue = [...decisions, ...book.queue.filter((j) => !isDecision(j.op))];
    save(decisions.length ? book : { ...book, consent: null, refused: true });
  }
  // Refused as invalid, so it was never applied: correcting or deleting the record may rewrite the request.
  function reopen(key: string) {
    const book = read(),
      job = book.queue.find((j) => j.key === key);
    if (!job) return;
    job.sent = false;
    save(book);
  }
  async function drain(
    send: (op: Operation<W> & { owner: string }, key: string) => Promise<{ id: string; action: string }>,
  ) {
    for (let i = 0; i < 25; i++) {
      const first = read();
      // Deletions do not depend on the authorization that a refused record is waiting for.
      const job = first.refused ? first.queue.find((j) => !isWrite(j.op)) : first.queue[0];
      if (!job) return;
      if (!job.sent) {
        job.sent = true;
        save(first);
      }
      let ack: { id: string; action: string };
      try {
        ack = await send({ ...job.op, owner }, job.key);
      } catch (e) {
        const { status, code } = e as { status?: number; code?: string };
        if (isWrite(job.op) && code === "CONSENT_REQUIRED") {
          refuse(job.key);
          continue;
        }
        if (status === 400) reopen(job.key);
        throw e;
      }
      if (ack.id !== job.op.id || ack.action !== job.op.action) throw Error("Confirmação inválida.");
      const book = read(),
        place = book.queue.findIndex((j) => j.key === job.key);
      if (place === -1) return;
      book.queue.splice(place, 1);
      save(book);
    }
  }
  async function pull(load: () => Promise<R[]>, loadConsent?: () => Promise<Consent | null>) {
    const current = read();
    if (current.queue.length) return;
    const rows = await load();
    const consent = loadConsent ? await loadConsent() : current.consent;
    if (read().version === current.version)
      save({ ...current, consent, refused: false, rows: sorted([...new Map(rows.map((x) => [x.id, x])).values()]) });
  }
  return { read, save, accept, revoke, remove, drain, pull };
}
