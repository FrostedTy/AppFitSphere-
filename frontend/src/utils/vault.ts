import type { Training } from "./local";
export type Photo = { id: string; date: string; position: string; note: string; image: string };
type IO = {
  put: (key: string, value: Uint8Array) => Promise<void>;
  get: (key: string) => Promise<Uint8Array>;
  erase: (key: string) => Promise<void>;
};
export function vault(store: Pick<Training, "read" | "write">, owner: string, io: IO) {
  const ids = () => store.read<string[]>("photos6") ?? [];
  const key = (id: string) => {
    if (!/^[a-f0-9-]{36}$/.test(id) || !/^[a-f0-9-]{36}$/.test(owner)) throw Error("Identificador inválido.");
    return "body-" + owner + "-" + id;
  };
  const check = (id: string) => {
    if (!ids().includes(id)) throw Error("Foto indisponível.");
    return key(id);
  };
  type Pending = Record<string, "save" | "remove">;
  const pending = () => store.read<Pending>("photos6-pending") ?? {};
  const mark = (id: string, op?: Pending[string]) => {
    const next = pending();
    if (op) next[id] = op;
    else delete next[id];
    store.write("photos6-pending", next);
  };
  const settle = async (id: string, op: Pending[string]) => {
    if (op === "remove" || !ids().includes(id)) await io.erase(key(id));
    if (op === "remove")
      store.write(
        "photos6",
        ids().filter((x) => x !== id),
      );
    mark(id);
  };
  return {
    ids,
    async recover() {
      for (const [id, op] of Object.entries(pending())) await settle(id, op);
    },
    async save(p: Photo) {
      const name = key(p.id);
      if (
        pending()[p.id] ||
        ids().includes(p.id) ||
        !p.position.trim() ||
        !p.image ||
        p.image.length > 6000000
      )
        throw Error("Revise a foto e a posição.");
      mark(p.id, "save");
      try {
        await io.put(name, new TextEncoder().encode(JSON.stringify(p)));
        store.write("photos6", [p.id, ...ids()]);
      } catch (e) {
        await settle(p.id, "save");
        throw e;
      }
      mark(p.id);
    },
    async read(id: string): Promise<Photo> {
      const p = JSON.parse(new TextDecoder().decode(await io.get(check(id))));
      if (p.id !== id) throw Error("Foto inconsistente.");
      return p;
    },
    // Includes interrupted operations, whose file or key may still exist.
    async destroy() {
      for (const id of new Set([...ids(), ...Object.keys(pending())])) {
        mark(id, "remove");
        await settle(id, "remove");
      }
    },
    async remove(id: string) {
      check(id);
      mark(id, "remove");
      await settle(id, "remove");
    },
  };
}
