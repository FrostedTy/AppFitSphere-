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
  return {
    ids,
    async save(p: Photo) {
      const name = key(p.id);
      if (ids().includes(p.id) || !p.position.trim() || !p.image || p.image.length > 6000000)
        throw Error("Revise a foto e a posição.");
      try {
        await io.put(name, new TextEncoder().encode(JSON.stringify(p)));
        store.write("photos6", [p.id, ...ids()]);
      } catch (e) {
        await io.erase(name);
        throw e;
      }
    },
    async read(id: string): Promise<Photo> {
      const p = JSON.parse(new TextDecoder().decode(await io.get(check(id))));
      if (p.id !== id) throw Error("Foto inconsistente.");
      return p;
    },
    async remove(id: string) {
      await io.erase(check(id));
      store.write(
        "photos6",
        ids().filter((x) => x !== id),
      );
    },
  };
}
