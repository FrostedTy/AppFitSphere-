import { test } from "node:test";
import assert from "node:assert/strict";
import { blockStore, withBlock } from "../src/utils/blocks.ts";

const a = { id: "a", name: "Supino" },
  b = { id: "b", name: "Remada" };
const avoid = { exerciseId: "b", name: "Remada", kind: "avoid", reason: "dislike" };
function memory() {
  const data = new Map();
  return { read: (k) => data.get(k) ?? null, write: (k, v) => void data.set(k, v) };
}
function account(entries = []) {
  const api = {
    pref: { version: 3, equipment: ["Polia"], experience: "Iniciante", entries },
    bodies: [],
    ready: async () => true,
    load: async () => structuredClone(api.pref),
    async save(body) {
      if (body.version !== api.pref.version) throw Object.assign(Error("conflito"), { status: 409 });
      api.bodies.push(body);
      api.pref = {
        ...body,
        version: body.version + 1,
        entries: body.entries.map((x) => ({ ...x, name: x.exerciseId })),
      };
    },
  };
  return api;
}

test("blocks: toggling keeps other preferences and never carries a reason", () => {
  const on = withBlock([avoid], a, true);
  assert.deepEqual(on, [avoid, { exerciseId: "a", name: "Supino", kind: "restrict" }]);
  assert.equal(withBlock(on, a, true), on);
  assert.deepEqual(withBlock(on, a, false), [avoid]);
  // Unblocking must not erase a milder preference.
  const mild = [avoid];
  assert.equal(withBlock(mild, b, false), mild);
  assert.deepEqual(withBlock(mild, b, true), [{ exerciseId: "b", name: "Remada", kind: "restrict" }]);
  const full = Array.from({ length: 500 }, (_, i) => ({ exerciseId: "x" + i, name: "", kind: "avoid" }));
  assert.throws(() => withBlock(full, a, true), /500/);
  assert.equal(withBlock(full, { id: "x1", name: "" }, true).length, 500);
});

test("blocks: the account is updated once and the device copy follows it", async () => {
  const store = memory(),
    api = account([avoid]),
    blocks = blockStore(store, api);
  assert.deepEqual(blocks.read(), []);
  await blocks.set(a, true);
  await blocks.set(a, true);
  assert.equal(api.bodies.length, 1);
  assert.deepEqual(api.bodies[0], {
    version: 3,
    equipment: ["Polia"],
    experience: "Iniciante",
    entries: [
      { exerciseId: "b", kind: "avoid", reason: "dislike" },
      { exerciseId: "a", kind: "restrict" },
    ],
  });
  assert.deepEqual(blockStore(store, api).read(), ["a"]);
  await blocks.set(a, false);
  assert.deepEqual(blocks.read(), []);
  assert.equal(api.pref.entries.length, 1);
});

test("blocks: failures and pending profile answers change nothing on the device", async () => {
  const api = account(),
    blocks = blockStore(memory(), api);
  const save = api.save;
  // Applied on the account, but the confirmation was lost.
  api.save = async (body) => {
    await save(body);
    throw Error("rede");
  };
  await assert.rejects(blocks.set(a, true), /rede/);
  assert.deepEqual(blocks.read(), []);
  api.save = save;
  await blocks.set(a, true);
  assert.equal(api.bodies.length, 1);
  assert.deepEqual(blocks.read(), ["a"]);
  api.ready = async () => false;
  await assert.rejects(blocks.set(b, true), /Perfil/);
  assert.deepEqual(blocks.read(), ["a"]);
  assert.equal(api.bodies.length, 1);
});

test("blocks: an older answer never undoes a newer change", async () => {
  const api = account(),
    blocks = blockStore(memory(), api);
  let release;
  const load = api.load;
  const old = await load();
  api.load = () => new Promise((done) => (release = () => done(old)));
  const refreshing = blocks.refresh();
  api.load = load;
  await blocks.set(a, true);
  release();
  await refreshing;
  assert.deepEqual(blocks.read(), ["a"]);
  api.pref.entries = [];
  await blocks.refresh();
  assert.deepEqual(blocks.read(), []);
});
