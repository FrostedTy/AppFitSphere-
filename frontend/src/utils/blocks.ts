import type { Training } from "./local";
import type { Entry, Pref } from "./plans";

type Named = { id: string; name: string };
type IO = {
  // The profile shares the version of this document. It must have nothing waiting to be sent.
  ready: () => Promise<boolean>;
  load: () => Promise<Pref>;
  save: (body: Omit<Pref, "entries"> & { entries: Omit<Entry, "name">[] }) => Promise<unknown>;
};
// Blocked exercises are the "restrict" entries of the training preferences. No reason is asked or sent.
export function withBlock(entries: Entry[], { id, name }: Named, on: boolean): Entry[] {
  const old = entries.find((x) => x.exerciseId === id);
  if (on === (old?.kind === "restrict")) return entries;
  const rest = entries.filter((x) => x.exerciseId !== id);
  if (!on) return rest;
  if (rest.length >= 500) throw Error("Use até 500 preferências. Remova alguma antes de bloquear.");
  return [...rest, { exerciseId: id, name, kind: "restrict" }];
}
// The device copy only marks exercises offline. The account remains the source.
export function blockStore(store: Pick<Training, "read" | "write">, io: IO) {
  let edits = 0;
  const read = () => store.read<string[]>("blocked7") ?? [];
  function keep(entries: Entry[]) {
    edits++;
    store.write(
      "blocked7",
      entries.filter((x) => x.kind === "restrict").map((x) => x.exerciseId),
    );
  }
  async function refresh() {
    const before = edits,
      { entries } = await io.load();
    // A change made while loading is newer than this answer.
    if (before === edits) keep(entries);
  }
  async function set(exercise: Named, on: boolean) {
    if (!(await io.ready()))
      throw Error("Seu perfil tem respostas aguardando envio. Abra o Perfil, conclua e tente de novo.");
    // Reading first makes a repeated tap safe when the previous confirmation was lost.
    const pref = await io.load(),
      entries = withBlock(pref.entries, exercise, on);
    if (entries !== pref.entries)
      await io.save({ ...pref, entries: entries.map(({ name: _name, ...x }) => x) });
    keep(entries);
  }
  return { read, keep, refresh, set };
}
