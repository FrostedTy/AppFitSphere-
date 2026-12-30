import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { onReconnect, sqlite, syncOpen, training } from "../src/utils/local.ts";
import {
  begin,
  exercise,
  swap,
  pause,
  elapsed,
  clock,
  adjust,
  hold,
  left,
  stopRest,
  totals,
  remainingLabel,
  inputKey,
  unsavedInputs,
  complete,
} from "../src/utils/execution.ts";
const path = join(tmpdir(), "training-" + randomUUID() + ".db");
let db;
function open() {
  db = new DatabaseSync(path);
  return sqlite({
    execSync: (q) => db.exec(q),
    getFirstSync: (q, ...a) => db.prepare(q).get(...a),
    getAllSync: (q, ...a) => db.prepare(q).all(...a),
    runSync: (q, ...a) => db.prepare(q).run(...a),
  });
}
const make = () =>
  exercise(
    {
      id: randomUUID(),
      name: "Supino",
      tracking: "Carga e repetições",
      secondary: [],
      equipment: [],
      muscleGroup: "Peito",
    },
    randomUUID(),
  );
const run = () => begin(randomUUID(), "A", [make()], 1000);
test("clock: device sleep counts as elapsed time while the monotonic clock is suspended", () => {
  const read = clock(1000000, 0);
  // A 90 s rest starts, then the phone sleeps for 80 of the next 90 seconds.
  const rest = { start: 1000000, end: 1090000, held: 0, left: null, paused: null, item: "I", set: "S" };
  const awake = read(1090000, 10000);
  assert.deepEqual(awake, { now: 1090000, drift: false });
  assert.equal(left(rest, awake.now), 0);
  // The process survives overnight. A workout started from the wall clock must be finishable.
  const started = 1090000 + 8 * 3600000;
  assert.deepEqual(read(started, 20000), { now: started, drift: false });
  assert.deepEqual(read(started + 5000, 25000), { now: started + 5000, drift: false });
});
test("clock: a wall clock moved back never rewinds the session and recovers when corrected", () => {
  const read = clock(1000000, 0);
  assert.deepEqual(read(1010000, 10000), { now: 1010000, drift: false });
  assert.deepEqual(read(410000, 20000), { now: 1020000, drift: true });
  assert.deepEqual(read(420000, 30000), { now: 1030000, drift: true });
  assert.deepEqual(read(1040000, 40000), { now: 1040000, drift: false });
});
test("timers: restart, pauses, drift, rest adjustments and elapsed rest", () => {
  let r = pause(run(), 4000);
  assert.equal(elapsed(r, 9000).active, 3000);
  r = pause(JSON.parse(JSON.stringify(r)), 10000);
  assert.deepEqual(elapsed(r, 12000), { total: 11000, active: 5000 });
  assert.deepEqual(clock(500000, 0)(1000, 1000), { now: 501000, drift: true });
  let rest = { start: 1000, end: 61000, held: 0, left: null, paused: null, item: r.items[0].id, set: "S" };
  rest = hold(rest, 11000);
  assert.equal(left(rest, 20000), 50000);
  rest = adjust(rest, 15000, 21000);
  rest = hold(rest, 31000);
  assert.equal(left(rest, 32000), 64000);
  r.items[0].sets = [{ id: "S", done: true, data: {} }];
  assert.equal(stopRest({ ...r, rest }, 41000).items[0].sets[0].data.restSeconds, 20);
});
test("swap preserves prior sets and separates volume and incomplete targets", () => {
  const r = run();
  r.items[0].targets = [{}, {}];
  r.items[0].sets = [{ done: true, data: { weightKg: 25, repetitions: 6 } }];
  const out = swap(r, 0, { ...make(), mode: "Tempo" });
  assert.equal(out.items[1].sets.length, 0);
  assert.equal(out.items[1].replaces, r.items[0].id);
  out.items[1].sets.push({ done: true, data: { seconds: 30, weightKg: 20 } });
  assert.equal(totals(out).volume, 150);
  assert.equal(totals(out).missing, 1);
  assert.ok(!complete({ repetitions: 8 }, "Carga e repetições"));
  assert.ok(complete({ seconds: 40 }, "Tempo"));
});
test("summary: exercises without prescribed sets are reported as not performed", () => {
  const r = begin(randomUUID(), "Push B", Array.from({ length: 8 }, make), 1000);
  r.items[0].sets = [1, 2].map(() => ({
    id: randomUUID(),
    done: true,
    data: { weightKg: 60, repetitions: 10 },
  }));
  const stats = totals(r);
  assert.deepEqual([stats.exercises, stats.missing, stats.untouched], [1, 0, 7]);
  assert.equal(remainingLabel(stats, true), "7 exercícios não realizados");
  assert.equal(remainingLabel(stats, false), "7 exercícios restantes");
  // A swapped exercise counts once, through its substitute.
  assert.equal(totals(swap(r, 1, make())).untouched, 7);
  r.items[1].targets = [{}, {}, {}];
  assert.equal(remainingLabel(totals(r), true), "3 séries e 7 exercícios não realizados");
  assert.equal(remainingLabel({ missing: 1, untouched: 0 }, true), "1 série não realizada");
  assert.equal(remainingLabel({ missing: 0, untouched: 1 }, false), "1 exercício restante");
  assert.equal(remainingLabel({ missing: 0, untouched: 0 }, true), "0 séries não realizadas");
});
test("finish: typed values never saved are reported for every exercise of the session", () => {
  const r = begin(randomUUID(), "A", Array.from({ length: 6 }, make), 1000);
  const blank = { kind: "work", bodyweight: false };
  const drafts = new Map(
    [
      { index: 0, planned: false, value: { ...blank, repetitions: "7", weightKg: "43" } },
      { index: 0, planned: false, value: blank },
      { index: 0, planned: false, value: { ...blank, repetitions: " ", notes: "" } },
      { index: 0, planned: true, value: { ...blank, repetitions: "10" } },
      null,
      { index: 1, planned: false, value: { ...blank, weightKg: "0" } },
    ].map((draft, i) => [inputKey(r, r.items[i]), draft]),
  );
  assert.deepEqual(unsavedInputs(r, (k) => drafts.get(k) ?? null), [0, 5]);
  // Values of another session never leak into this one.
  assert.deepEqual(unsavedInputs({ ...r, id: randomUUID() }, (k) => drafts.get(k) ?? null), []);
});
test("reconnect: sends once when the connection returns and ignores other updates", () => {
  let sent = 0;
  const listen = onReconnect(() => sent++);
  for (const isConnected of [true, null, true]) listen({ isConnected });
  assert.equal(sent, 0);
  for (const isConnected of [false, null, false, true, true]) listen({ isConnected });
  assert.equal(sent, 1);
  for (const isConnected of [false, true]) listen({ isConnected });
  assert.equal(sent, 2);
});
test("real SQLite: offline start, draft, restart, rotation and isolation", async () => {
  const first = training(open(), "a", randomUUID),
    r = run();
  first.write("plan-draft", { name: "A" });
  first.write("cache", { plans: [1] });
  first.record(r);
  assert.throws(() => first.record(run()));
  db.close();
  const kv = open(),
    a = training(kv, "a", randomUUID),
    b = training(kv, "b", randomUUID);
  assert.deepEqual(a.read("plan-draft"), { name: "A" });
  assert.equal(b.read("plan-draft"), null);
  assert.equal(b.list().length, 0);
  assert.equal(a.get(r.id).run.id, r.id);
  assert.deepEqual(a.read("cache").plans, [1]);
  await b.drain(r.id, () => assert.fail("wrong account"));
  a.write("plan-draft", null);
  assert.equal(a.read("plan-draft"), null);
  db.close();
});
test("persistent queue: partial success, login expiry, lost response, retry keys and conflict", async () => {
  const a = training(open(), "c", randomUUID),
    r = run();
  a.record(r);
  for (let n = 0; n < 30; n++) a.record({ ...r, notes: String(n) });
  const pending = a.get(r.id).pending;
  assert.equal(pending.length, 2);
  await assert.rejects(
    a.drain(r.id, async ({ base }) => {
      if (base) throw { status: 401 };
      return { id: r.id, revision: 1 };
    }),
  );
  assert.equal(a.get(r.id).revision, 1);
  await assert.rejects(
    a.drain(r.id, async () => {
      throw Error("offline");
    }),
  );
  await a.drain(r.id, async ({ run, base }, key) => {
    assert.equal(key, pending[1].key);
    assert.equal(run.notes, "29");
    return { id: r.id, revision: base + 1 };
  });
  a.record({ ...r, ended: 5000 });
  await assert.rejects(
    a.drain(r.id, async () => {
      throw { status: 409 };
    }),
  );
  assert.ok(a.get(r.id).conflict);
  assert.throws(() => a.record(r));
  db.close();
});
test("sessions open on another device arrive, and the ones finished there close here", async () => {
  const s = training(open(), "devices", randomUUID),
    never = () => false,
    none = () => assert.fail("unexpected request");
  const r = run(),
    remote = (value, revision) => ({ id: value.id, execution: value, revision });
  const sync = (rows, one = none, keep = never) => syncOpen(s, async () => rows, one, keep);
  await sync([remote(r, 2), { id: randomUUID(), execution: null, revision: null }]);
  assert.deepEqual(s.list().map((x) => [x.run.id, x.revision, x.pending.length]), [[r.id, 2, 0]]);
  assert.throws(() => s.record(run()), /treino aberto/);
  // A session being edited keeps its version. Otherwise it advances and never goes back.
  await sync([remote({ ...r, notes: "3" }, 3)], none, (x) => x?.run.id === r.id);
  assert.equal(s.get(r.id).revision, 2);
  await sync([remote({ ...r, notes: "3" }, 3)]);
  await sync([remote(r, 2)]);
  assert.deepEqual([s.get(r.id).run.notes, s.get(r.id).revision], ["3", 3]);
  // A deleted session or a dropped connection leaves the local copy untouched.
  await sync([], async () => Promise.reject({ status: 404 }));
  await assert.rejects(sync([], async () => Promise.reject({ status: 0 })));
  assert.ok(!s.get(r.id).run.ended);
  // Unsent work is never replaced, even when the session ended elsewhere.
  s.record({ ...r, notes: "local" });
  await sync([]);
  await sync([remote({ ...r, notes: "4" }, 4)]);
  assert.deepEqual([s.get(r.id).run.notes, s.get(r.id).pending.length], ["local", 1]);
  await s.drain(r.id, async ({ base }) => ({ id: r.id, revision: base + 1 }));
  await sync([], async (id) => remote({ ...r, id, ended: 5000 }, 5));
  assert.equal(s.get(r.id).run.ended, 5000);
  s.record(run());
  assert.equal(s.list().filter((x) => !x.run.ended).length, 1);
  db.close();
});
test("SQLite write failure preserves previous durable state", () => {
  const kv = open(),
    a = training(kv, "d", randomUUID),
    r = run();
  a.record(r);
  db.exec("PRAGMA query_only=ON");
  assert.throws(() => a.record({ ...r, notes: "unsaved" }));
  assert.equal(a.get(r.id).run.notes, "");
  db.close();
});
test("SQLite performance: 50 items, 500 rows and 100 saves, 50 recoveries", () => {
  const a = training(open(), "perf", randomUUID),
    r = run();
  r.items = Array.from({ length: 50 }, () => ({
    ...make(),
    sets: Array.from({ length: 10 }, () => ({
      id: randomUUID(),
      done: true,
      data: { kind: "work", weightKg: 20, repetitions: 8 },
    })),
  }));
  const before = process.memoryUsage().heapUsed,
    t = performance.now();
  for (let i = 0; i < 100; i++) a.record({ ...r, notes: String(i) });
  const u = performance.now();
  for (let i = 0; i < 50; i++) assert.equal(a.get(r.id).run.notes, "99");
  console.log(
    "SQLite mean ms save/read and heap delta bytes",
    (u - t) / 100,
    (performance.now() - u) / 50,
    process.memoryUsage().heapUsed - before,
  );
  db.close();
});

test("SQLite backlog: 60 independent sessions, ACKs after reconnect, partial writes survive restart", async () => {
  const s = training(open(), "backlog", randomUUID);
  for (let n = 0; n < 60; n++) {
    const r = run();
    s.record(r);
    s.record({ ...r, ended: 5000, items: r.items.map((i) => ({ ...i, skipped: true })) });
  }
  db.close();
  const a = training(open(), "backlog", randomUUID);
  const start = performance.now();
  let count = 0;
  for (const row of a.list())
    await a.drain(row.run.id, async ({ run, base }) => {
      count++;
      return { id: run.id, revision: base + 1 };
    });
  console.log("SQLite 120 local acknowledgements ms", performance.now() - start);
  assert.equal(count, 120);
  assert.ok(a.list().every((x) => x.revision === 2 && !x.pending.length));
  db.close();
});

test("offline unmark is acknowledged before removal after prior sync", async () => {
  const a = training(open(), "unmark", randomUUID),
    r = run();
  const next = (sets) => ({ ...r, items: [{ ...r.items[0], sets }] });
  const row = { id: "one", done: true, data: { kind: "work", weightKg: 10, repetitions: 5 } };
  a.record(next([row]));
  a.record(next([{ ...row, done: false }]));
  a.record(next([]));
  const observed = [];
  await a.drain(r.id, async ({ run, base }) => {
    observed.push(run.items[0].sets[0]?.done);
    return { id: r.id, revision: base + 1 };
  });
  assert.deepEqual(observed, [true, false, undefined]);
  db.close();
});

test("SQLite retains the last valid packet when UTF-8 data exceeds the API limit", () => {
  const store = training(open(), "bytes", randomUUID);
  const r = run();
  store.record(r);
  const before = store.get(r.id);
  const items = Array.from({ length: 6 }, () => ({
    ...make(),
    sets: Array.from({ length: 100 }, () => ({
      id: randomUUID(),
      done: false,
      data: { kind: "work", notes: "á".repeat(1000) },
    })),
  }));
  assert.throws(() => store.record({ ...r, items }), /1 MB/);
  assert.deepEqual(store.get(r.id), before);
  db.close();
});
