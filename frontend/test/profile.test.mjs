import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { sqlite, training } from "../src/utils/local.ts";
import { emptyProfile, merge, oneAtATime, profileStore, same } from "../src/utils/profile.ts";

const owner = randomUUID();
function fixture(t) {
  const path = join(tmpdir(), randomUUID() + ".db");
  let db;
  t.after(() => db?.isOpen && db.close());
  return (account = owner) => {
    if (db?.isOpen) db.close();
    db = new DatabaseSync(path);
    const store = training(
      sqlite({
        execSync: (q) => db.exec(q),
        getFirstSync: (q, ...a) => db.prepare(q).get(...a),
        getAllSync: (q, ...a) => db.prepare(q).all(...a),
        runSync: (q, ...a) => db.prepare(q).run(...a),
      }),
      account,
      randomUUID,
    );
    return profileStore(store, account, randomUUID);
  };
}
// Same contract as the API: optimistic version and replay of an accepted key.
function account(version = 0, value = emptyProfile()) {
  const receipts = new Map();
  const api = {
    version,
    value,
    calls: [],
    async send({ owner: _owner, version, ...profile }, key) {
      api.calls.push(key);
      if (receipts.has(key)) return receipts.get(key);
      if (version !== api.version) throw Object.assign(Error("conflito"), { status: 409 });
      api.value = profile;
      receipts.set(key, { version: ++api.version });
      return receipts.get(key);
    },
    load: async () => ({ ...api.value, version: api.version }),
  };
  return api;
}
const make = (patch) => ({ ...emptyProfile(), ...patch });

test("profile: offline answers survive restart, stay per account and coalesce before sending", async (t) => {
  const open = fixture(t),
    api = account();
  let store = open();
  store.save(emptyProfile());
  assert.equal(store.read().queue.length, 0);
  store.save(make({ goal: "strength" }));
  store.save(make({ goal: "strength", days: [5, 1], equipment: [] }));
  store = open();
  assert.equal(store.read().queue.length, 1);
  assert.deepEqual(store.read().value.days, [1, 5]);
  assert.deepEqual(store.read().value.equipment, []);
  assert.ok(same(open(randomUUID()).read().value, emptyProfile()));
  store = open();
  await store.drain(api.send, api.load);
  assert.equal(api.calls.length, 1);
  assert.equal(api.value.goal, "strength");
  assert.deepEqual([store.read().version, store.read().queue.length], [1, 0]);
  store.save(make({ goal: "strength", days: [5, 1], equipment: [] }));
  assert.equal(store.read().queue.length, 0);
});
test("profile: lost confirmation retries the same key and later edits follow it", async (t) => {
  const open = fixture(t),
    api = account();
  let store = open();
  store.save(make({ minutes: 45 }));
  await assert.rejects(
    store.drain(async (body, key) => {
      await api.send(body, key);
      throw Error("lost ACK");
    }, api.load),
    /lost ACK/,
  );
  store = open();
  store.save(make({ minutes: 60 }));
  store.save(make({ minutes: 90 }));
  await store.drain(api.send, api.load);
  assert.equal(api.calls[0], api.calls[1]);
  assert.equal(new Set(api.calls).size, 2);
  assert.deepEqual([api.version, api.value.minutes, store.read().queue.length], [2, 90, 0]);
});
test("profile: a change made elsewhere is never replaced without a decision", async (t) => {
  const open = fixture(t);
  for (const keep of ["device", "account"]) {
    const api = account(3, make({ goal: "strength", equipment: ["Halteres"] }));
    const store = open(randomUUID());
    store.save(make({ goal: "habit" }));
    await store.drain(api.send, api.load);
    assert.equal(store.read().conflict.version, 3);
    assert.equal(store.read().value.goal, "habit");
    await store.drain(api.send, api.load);
    assert.deepEqual(api.value.equipment, ["Halteres"]);
    store.resolve(keep);
    await store.drain(api.send, api.load);
    assert.equal(store.read().conflict, undefined);
    assert.equal(api.value.goal, keep === "device" ? "habit" : "strength");
    assert.ok(same(store.read().value, api.value));
  }
  const api = account(3, make({ goal: "habit" })),
    store = open(randomUUID());
  store.save(make({ goal: "habit" }));
  await store.drain(api.send, api.load);
  assert.deepEqual([store.read().conflict, store.read().version, store.read().queue.length], [undefined, 3, 0]);
});
test("profile: changes that do not clash are joined without asking", async (t) => {
  const open = fixture(t),
    id = randomUUID(),
    api = account(1, make({ goal: "strength", days: [1] }));
  let store = open(id);
  await store.pull(api.load);
  store.save(make({ goal: "endurance", days: [1] }));
  // Another screen raised the shared version without touching the profile.
  api.version = 2;
  store = open(id);
  await store.drain(api.send, api.load);
  assert.deepEqual([api.version, api.value.goal, store.read().queue.length], [3, "endurance", 0]);
  assert.equal(store.read().conflict, undefined);
  // Different answers changed on each side: both survive.
  store.save(make({ goal: "habit", days: [1] }));
  api.value = { ...api.value, equipment: ["Polia"] };
  api.version = 4;
  await store.drain(api.send, api.load);
  assert.deepEqual([api.value.goal, api.value.equipment, api.version], ["habit", ["Polia"], 5]);
  assert.ok(same(store.read().value, api.value));
  // The same answer changed on both sides still needs a decision, and nothing is sent.
  store.save({ ...api.value, minutes: 45 });
  api.value = { ...api.value, minutes: 60 };
  api.version = 6;
  await store.drain(api.send, api.load);
  assert.deepEqual([store.read().conflict.minutes, api.value.minutes, api.version], [60, 60, 6]);
});
test("profile: pending answers saved by an older app still ask when versions differ", async (t) => {
  const data = new Map([
      ["profile7", { value: make({ goal: "habit" }), version: 1, queue: [{ key: "k", value: make({ goal: "habit" }) }] }],
    ]),
    memory = { read: (k) => data.get(k) ?? null, write: (k, v) => void data.set(k, v) },
    store = profileStore(memory, owner, randomUUID),
    api = account(2, make({ equipment: ["Polia"] }));
  await store.drain(api.send, api.load);
  assert.equal(store.read().conflict.version, 2);
  assert.equal(api.version, 2);
});
test("profile: joining keeps a cleared answer and ignores selection order", () => {
  const base = make({ goal: "habit", days: [1, 3], minutes: 45 });
  const joined = merge({ ...base, goal: null, days: [3, 1] }, base, { ...base, minutes: 60 });
  assert.equal(joined.clash, false);
  assert.ok(same(joined.value, make({ days: [1, 3], minutes: 60 })));
  assert.equal(merge({ ...base, minutes: 90 }, base, { ...base, minutes: 90 }).clash, false);
  const clash = merge({ ...base, minutes: 30 }, base, { ...base, minutes: 90 });
  assert.deepEqual([clash.clash, clash.value.minutes], [true, 30]);
});
test("profile: reconnecting during a stuck attempt sends again at once", async () => {
  let clock = 0,
    active = 0;
  const calls = [];
  const sync = oneAtATime(
    (pull) =>
      new Promise((resolve, reject) => {
        assert.equal(++active, 1);
        const end = (fn) => () => (active--, fn());
        calls.push({ pull, ok: end(resolve), fail: end(() => reject(Error("offline"))) });
      }),
    120000,
    () => clock,
  );
  const settle = () => new Promise((resolve) => setImmediate(resolve));
  sync(true);
  sync();
  calls[0].fail();
  await settle();
  // Without a forced request the delay holds.
  assert.equal(calls.length, 1);
  sync();
  assert.equal(calls.length, 1);
  clock = 120000;
  sync();
  assert.equal(calls.length, 2);
  // Repeated requests during the stuck attempt become a single new one.
  sync(true);
  sync(true);
  calls[1].fail();
  await settle();
  assert.equal(calls.length, 3);
  calls[2].ok();
  await settle();
  assert.equal(calls.length, 3);
  sync(false, true);
  assert.equal(calls[3].pull, true);
});
test("profile: a late download never overwrites a newer local answer", async (t) => {
  const store = fixture(t)(),
    api = account(2, make({ goal: "endurance" }));
  await store.pull(async () => {
    store.save(make({ goal: "strength" }));
    return api.load();
  });
  assert.equal(store.read().value.goal, "strength");
  await store.pull(() => assert.fail("pending answers must not be replaced"));
});
