import type { Local, Run } from "./execution";
export type KV = {
  read: (k: string) => string | null;
  write: (k: string, v: string) => void;
  keys: (prefix: string) => string[];
  remove: (prefix: string) => void;
};
export type Sql = {
  execSync: (sql: string) => unknown;
  getFirstSync: (sql: string, ...args: string[]) => unknown;
  getAllSync: (sql: string, ...args: string[]) => unknown[];
  runSync: (sql: string, ...args: string[]) => unknown;
};
export function sqlite(db: Sql): KV {
  db.execSync(
    "PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS training(k TEXT PRIMARY KEY,v TEXT NOT NULL)",
  );
  return {
    read: (k) => (db.getFirstSync("SELECT v FROM training WHERE k=?", k) as { v: string } | null)?.v ?? null,
    write: (k, v) => {
      db.runSync("INSERT INTO training(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", k, v);
    },
    keys: (prefix) =>
      (
        db.getAllSync("SELECT k FROM training WHERE substr(k,1,length(?))=?", prefix, prefix) as {
          k: string;
        }[]
      ).map((row) => row.k),
    remove: (prefix) => {
      db.runSync("DELETE FROM training WHERE substr(k,1,length(?))=?", prefix, prefix);
      // Rebuild the file and empty the journal: earlier edits leave copies of the content in free space.
      db.execSync("VACUUM");
      db.execSync("PRAGMA wal_checkpoint(TRUNCATE)");
    },
  };
}
// Fires once when a connection returns after being lost, not on every network update.
export function onReconnect(run: () => void) {
  let offline = false;
  return ({ isConnected }: { isConnected: boolean | null }) => {
    if (isConnected === false) offline = true;
    else if (isConnected && offline) {
      offline = false;
      run();
    }
  };
}
type Ack = { id: string; revision: number };
export function training(db: KV, owner: string, uuid: () => string) {
  if (!owner || owner.includes(":")) throw Error("Conta inválida");
  const prefix = "fit5:" + owner + ":";
  function read<T>(k: string): T | null {
    const raw = db.read(prefix + k);
    return raw === null ? null : JSON.parse(raw);
  }
  let erased = false;
  const write = (k: string, v: unknown) => {
    // A late response or draft must not bring erased data back.
    if (!erased) db.write(prefix + k, JSON.stringify(v));
  };
  function erase() {
    erased = true;
    db.remove(prefix);
  }
  const get = (id: string) => read<Local>("run:" + id);
  const list = () =>
    db
      .keys(prefix + "run:")
      .map((k) => get(k.slice((prefix + "run:").length))!)
      .sort((a, b) => b.run.started - a.run.started);
  const save = (x: Local) => {
    write("run:" + x.run.id, x);
    return x;
  };
  function record(run: Run) {
    // Match Express' 1 MiB JSON limit before queuing a packet which would permanently block retries.
    const json = JSON.stringify({ owner, base: Number.MAX_SAFE_INTEGER, run });
    if (json.length > 349525 && new TextEncoder().encode(json).length > 1048576)
      throw Error("Sessão acima de 1 MB. Reduza as observações ou divida o treino.");
    const old = get(run.id);
    if (old?.run.ended) throw Error("Sessão já encerrada.");
    if (!old && list().some((x) => !x.run.ended)) throw Error("Retome ou finalize o treino aberto.");
    // The head may already have been accepted remotely. Only coalesce unsent successors.
    const retained = old?.pending.slice(0, -1) ?? [];
    const tail = old?.pending.at(-1);
    if (tail) {
      // A previously synchronized completed row must be unmarked before deletion.
      const ids = new Set(run.items.flatMap((item) => item.sets.map((row) => row.id)));
      if (!retained.length || tail.run.items.some((item) => item.sets.some((row) => !ids.has(row.id))))
        retained.push(tail);
    }
    const pending = [...retained, { run, key: uuid() }];
    return save({ ...old, run, pending, revision: old?.revision ?? 0 });
  }
  function receive(run: Run, revision: number) {
    const old = get(run.id);
    if (old?.pending.length || (old && old.revision >= revision)) return old;
    return save({ run, revision, pending: [] });
  }
  async function drain(
    id: string,
    send: (body: { owner: string; base: number; run: Run }, key: string) => Promise<Ack>,
  ) {
    for (let n = 0; n < 8; n++) {
      const x = get(id);
      if (!x?.pending.length || x.conflict) return;
      const job = x.pending[0];
      let ack: Ack;
      try {
        ack = await send({ owner, base: x.revision, run: job.run }, job.key);
      } catch (error) {
        const latest = get(id)!;
        if (
          latest.pending[0]?.key === job.key &&
          [400, 403, 404, 409, 413].includes((error as { status: number }).status)
        )
          save({ ...latest, conflict: (error as Error).message || "Conflito" });
        throw error;
      }
      if (ack.id !== id || ack.revision !== x.revision + 1) throw Error("Confirmação inválida.");
      const latest = get(id)!;
      if (latest.pending[0]?.key !== job.key) return;
      save({ ...latest, revision: ack.revision, pending: latest.pending.slice(1) });
    }
  }

  function resolve(remote: Run, revision: number, expected: Local) {
    const old = get(remote.id);
    if (
      !old?.conflict ||
      !Number.isInteger(revision) ||
      revision < 1 ||
      revision < old.revision ||
      JSON.stringify(old) !== JSON.stringify(expected) ||
      (old.run.ended && !remote.ended && revision === old.revision)
    )
      throw Error("O conflito mudou. Compare novamente.");
    // Save the queue before replacing its active slot. A failed archive leaves the conflict intact.
    write("archive:" + remote.id + ":" + uuid(), old);
    return save({ run: remote, revision, pending: [] });
  }
  function archives() {
    return db.keys(prefix + "archive:").map((k) => read<Local>(k.slice(prefix.length))!);
  }
  return { read, write, get, list, record, receive, drain, resolve, archives, erase };
}
export type Training = ReturnType<typeof training>;
type RemoteSession = { id: string; execution?: Run | null; revision?: number | null };
// Brings sessions left open on another device, and closes here the ones finished there.
export async function syncOpen(
  store: Pick<Training, "get" | "list" | "receive">,
  open: () => Promise<RemoteSession[]>,
  one: (id: string) => Promise<RemoteSession>,
  keep: (local: Local | null) => boolean,
) {
  const accept = ({ id, execution, revision }: RemoteSession) => {
    if (execution?.id === id && revision && !keep(store.get(id))) store.receive(execution, revision);
  };
  const remote = await open();
  remote.forEach(accept);
  const known = new Set(remote.map((x) => x.id));
  for (const x of store.list()) {
    // Unsent work stays as it is: sending it reveals any conflict.
    if (x.run.ended || !x.revision || x.pending.length || known.has(x.run.id)) continue;
    try {
      accept(await one(x.run.id));
    } catch (error) {
      if ((error as { status?: number }).status !== 404) throw error;
    }
  }
}
