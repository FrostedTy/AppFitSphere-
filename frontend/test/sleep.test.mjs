import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { conflicts, hours, isLong, lasted, minutes, sleepDays, sleepDraft, sleepOf, sleepStore, wokeDay } from "../src/utils/sleep.ts";
import { bodyStore } from "../src/utils/body.ts";

const now = new Date("2026-06-10T15:00").getTime();
const draft = (extra) => ({ date: "10/06/2026", slept: "23:00", woke: "07:00", awake: "", quality: null, ...extra });
const night = (extra) => sleepOf(draft(extra), undefined, now);
function inZone(t, zone) {
  const before = process.env.TZ;
  t.after(() => (before === undefined ? delete process.env.TZ : (process.env.TZ = before)));
  process.env.TZ = zone;
}
function device() {
  const data = {},
    owner = randomUUID();
  const kv = { read: (k) => (data[k] ? JSON.parse(data[k]) : null), write: (k, v) => (data[k] = JSON.stringify(v)) };
  // Opening again reads what was written, as after a restart.
  return { kv, owner, open: () => sleepStore(kv, owner, randomUUID) };
}
const actions = (store) => store.read().queue.map((j) => j.op.action);
const ok = async ({ id, action }) => ({ id, action });
const refusal = async () => {
  throw Object.assign(Error("consent"), { status: 403, code: "CONSENT_REQUIRED" });
};

test("a night across midnight, a nap and typed shortcuts", () => {
  const x = night({ awake: "30", quality: 4 });
  assert.equal(minutes(x), 450);
  assert.equal(lasted(minutes(x)), "7 h 30 min");
  assert.equal(hours(x), "23:00 às 07:00");
  assert.equal(wokeDay(x), "2026-06-10");
  const nap = night({ slept: "1300", woke: "13.45" });
  assert.equal(wokeDay(nap), "2026-06-10");
  assert.deepEqual([minutes(nap), nap.awakeMinutes, nap.quality], [45, null, null]);
  assert.deepEqual([lasted(480), lasted(0), lasted(60)], ["8 h", "0 min", "1 h"]);
  assert.ok(!isLong(night({ slept: "15:00" })) && isLong(night({ slept: "14:59" })));
});
test("impossible dates, future, equal times and invalid awake time are refused", () => {
  for (const bad of [
    { date: "31/02/2026" }, { date: "2026" }, { date: "10/06/0026" }, { slept: "" }, { slept: "24:00" }, { woke: "7:60" },
    { slept: "07:00" }, { woke: "15:01" }, { date: "11/06/2026" }, { awake: "480" }, { awake: "1,5" }, { awake: "-1" },
  ])
    assert.throws(() => night(bad), undefined, JSON.stringify(bad));
  assert.equal(night({ awake: "0" }).awakeMinutes, 0);
});
test("a trip changes neither the hours nor the day, and a correction stays in the original zone", (t) => {
  inZone(t, "America/Sao_Paulo");
  const row = { ...sleepOf(draft({ slept: "22:30", woke: "00:10" }), undefined, now), id: "x", source: "MANUAL" };
  assert.equal(row.wokeOffset, -180);
  process.env.TZ = "Asia/Tokyo";
  assert.equal(new Date(row.wokeAt).getHours(), 12);
  assert.deepEqual([hours(row), wokeDay(row)], ["22:30 às 00:10", "2026-06-10"]);
  const { id, source, ...same } = row;
  assert.deepEqual(sleepOf(sleepDraft(row), row, now), same);
  const fixed = sleepOf({ ...sleepDraft(row), woke: "01:10" }, row, now);
  assert.equal(Date.parse(fixed.wokeAt) - Date.parse(row.wokeAt), 3600000);
  assert.equal(fixed.wokeOffset, -180);
});
test("clock change: the elapsed time counts, and an hour that did not exist is refused", (t) => {
  inZone(t, "Europe/Lisbon");
  // 29/03/2026, 01:00 becomes 02:00.
  assert.equal(minutes(night({ date: "29/03/2026" })), 420);
  assert.throws(() => night({ date: "29/03/2026", slept: "01:30" }));
});
test("days without a record are listed as such, naps add up and overlaps have no total", () => {
  const row = (extra) => ({ ...night(extra), id: randomUUID(), source: "MANUAL" });
  const rows = [row(), row({ slept: "13:00", woke: "14:00" }), row({ date: "01/05/2026" })];
  let days = sleepDays(rows, now);
  assert.equal(days.length, 8);
  assert.deepEqual([days[0].total, days[0].rows.length], [540, 2]);
  assert.deepEqual(days[1], { day: "2026-06-09", rows: [], total: null });
  assert.equal(days[7].day, "2026-05-01");
  // Ends exactly when the other begins: not an overlap.
  assert.equal(conflicts([...rows, row({ slept: "14:00", woke: "14:30" })]).length, 0);
  days = sleepDays([...rows, row({ slept: "13:30", woke: "14:30" })], now);
  assert.deepEqual([days[0].total, days[0].rows.length], [null, 3]);
});
test("nothing is saved without authorization; offline changes survive a restart and are sent once", async () => {
  const { open } = device();
  let store = open();
  assert.throws(() => store.record(night()), /Autorize/);
  assert.equal(store.read().rows.length, 0);
  store.accept();
  store.record(night());
  store = open();
  const [{ id }] = store.read().rows;
  store.record(night({ quality: 5 }), id);
  assert.deepEqual(actions(store), ["accept", "add"]);
  assert.throws(() => store.record(night({ slept: "06:00", woke: "08:00" })), /sobrepõe/);
  let sent = [];
  // The answer to the record is lost, so it may have been applied: the correction is a new request.
  await assert.rejects(store.drain(async (op, key) => {
    sent.push([op.action, key]);
    if (op.action === "add") throw Error("lost");
    return ok(op);
  }));
  store = open();
  store.record(night({ quality: 1 }), id);
  assert.deepEqual(actions(store), ["add", "edit"]);
  await store.drain(async (op, key) => {
    sent.push([op.action, key]);
    return ok(op);
  });
  assert.deepEqual(sent.map(([x]) => x), ["accept", "add", "add", "edit"]);
  assert.equal(sent[1][1], sent[2][1]);
  assert.equal(store.read().queue.length, 0);
  store.remove(id);
  assert.deepEqual(actions(store), ["remove"]);
});
test("every record carries a new salt, also in body measurements", () => {
  const { kv, open, owner } = device(),
    store = open(),
    body = bodyStore(kv, owner, randomUUID);
  store.accept();
  store.record(night());
  store.record(night({ slept: "13:00", woke: "14:00" }));
  body.record({ action: "add", id: "m", measuredAt: "2026-06-10T10:00:00.000Z", weightKg: 80, measurements: {}, notes: null });
  const salts = [...store.read().queue, ...body.read().queue].flatMap((j) => j.op.salt ?? []);
  assert.equal(new Set(salts).size, 3);
  assert.ok(!JSON.stringify([store.read().rows, body.read().rows]).includes("salt"));
});
test("a refused correction waits, while deletions are still sent", async () => {
  const store = device().open();
  store.accept();
  store.record(night());
  store.record(night({ slept: "13:00", woke: "14:00" }));
  await store.drain(ok);
  const [nap, main] = store.read().rows;
  store.record(night({ quality: 2 }), main.id);
  await store.drain(refusal);
  assert.ok(store.read().refused && !store.read().consent);
  store.remove(nap.id);
  await store.drain(async (op) => {
    assert.equal(op.action, "remove");
    return ok(op);
  });
  assert.deepEqual(actions(store), ["edit"]);
  // Still on the account, so deleting it here must reach the account.
  store.remove(main.id);
  assert.deepEqual(actions(store), ["remove"]);
});
test("withdrawal erases the device copy at once", () => {
  const store = device().open();
  store.accept();
  store.record(night());
  store.revoke(true);
  assert.deepEqual([store.read().rows.length, ...actions(store)], [0, "accept", "revoke"]);
  assert.throws(() => store.record(night()), /Autorize/);
});
test("a record refused as invalid can be corrected or deleted, and stops holding the queue", async () => {
  const store = device().open();
  store.accept();
  await store.drain(ok);
  const invalid = async () => {
    throw Object.assign(Error("invalid"), { status: 400, code: "REQUEST_ERROR" });
  };
  store.record(night());
  await assert.rejects(store.drain(invalid));
  assert.deepEqual([store.read().rows.length, store.read().queue.length], [1, 1]);
  store.record(night({ woke: "08:00" }), store.read().rows[0].id);
  // Still the creation, now with the corrected values.
  assert.deepEqual(actions(store), ["add"]);
  await assert.rejects(store.drain(invalid));
  store.remove(store.read().rows[0].id);
  assert.deepEqual(actions(store), []);
  // Without an answer the request may have been applied, so it is kept as it was.
  store.record(night());
  await assert.rejects(store.drain(async () => { throw Error("offline"); }));
  store.remove(store.read().rows[0].id);
  assert.deepEqual(actions(store), ["add", "remove"]);
});
