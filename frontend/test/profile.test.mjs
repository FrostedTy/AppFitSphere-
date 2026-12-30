import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { sqlite, training } from "../src/utils/local.ts";
import { emptyProfile, oneAtATime, profileStore, same } from "../src/utils/profile.ts";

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
    const api = account(3, make({ equipment: ["Halteres"] }));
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
    assert.equal(api.value.goal, keep === "device" ? "habit" : null);
    assert.ok(same(store.read().value, api.value));
  }
  const api = account(3, make({ goal: "habit" })),
    store = open(randomUUID());
  store.save(make({ goal: "habit" }));
  await store.drain(api.send, api.load);
  assert.deepEqual([store.read().conflict, store.read().version, store.read().queue.length], [undefined, 3, 0]);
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
