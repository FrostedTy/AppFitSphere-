import type { Training } from "./local";

// Each item has its own request with its current state, so one refused item never holds the others.
type Job = { id: string; key: string; salt: string; action: "put" | "remove"; at: string; refused?: string };
type Known = { id: string; at: string };
export type Book<T> = {
  items: T[];
  queue: Job[];
  version: number;
  // Absent until a server that knows the list answers. The list stays hidden until then.
  ready?: boolean;
};
export type Request<T> = { action: "put" | "remove"; id: string; at: string; salt: string; owner: string } & Partial<T>;

/** A list where the latest decision prevails, with the copy of this device and what still has to be sent. */
export function latestStore<T extends Known>(
  store: Pick<Training, "read" | "write">,
  name: string,
  owner: string,
  uuid: () => string,
  texts: { lost: string; refused: string },
) {
  const read = (): Book<T> => store.read<Book<T>>(name) ?? { items: [], queue: [], version: 0 };
  const save = (book: Book<T>) => store.write(name, { ...book, version: book.version + 1 });
  // Later than what this device already knows about the item, even when its clock is slow.
  const after = (...known: (string | undefined)[]) =>
    new Date(Math.max(Date.now(), ...known.map((x) => (x ? Date.parse(x) + 1 : 0)))).toISOString();
  const enqueue = (book: Book<T>, id: string, action: Job["action"], at: string) => {
    // Only the latest state matters. If an earlier request arrived, this one is newer and prevails.
    book.queue = [...book.queue.filter((j) => j.id !== id), { id, key: uuid(), salt: uuid(), action, at }];
  };
  const one = (book: Book<T>, id: string) => {
    const item = book.items.find((x) => x.id === id);
    if (!item) throw Error(texts.lost);
    return item;
  };
  function insert(book: Book<T>, content: Omit<T, "id" | "at">) {
    const item = { ...content, id: uuid(), at: after() } as T;
    book.items.push(item);
    enqueue(book, item.id, "put", item.at);
  }
  function replace(book: Book<T>, item: T) {
    const old = book.items.find((x) => x.id === item.id),
      next = { ...item, at: after(old?.at, item.at, book.queue.find((j) => j.id === item.id)?.at) };
    book.items = [...book.items.filter((x) => x.id !== item.id), next];
    enqueue(book, item.id, "put", next.at);
  }
  function remove(id: string) {
    const book = read(),
      item = book.items.find((x) => x.id === id);
    if (!item) return;
    book.items = book.items.filter((x) => x.id !== id);
    enqueue(book, id, "remove", after(item.at));
    save(book);
  }

  async function drain(send: (body: Request<T>, key: string) => Promise<{ id: string; action: string }>) {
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
        const ack = await send({ ...(action === "put" && item), id, action, at, salt, owner } as Request<T>, job.key);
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
    if (read().queue.length) throw Error(texts.refused);
  }
  async function pull(load: () => Promise<{ items: T[] }>) {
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
  return { read, save, one, insert, replace, remove, drain, pull };
}
