import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { checkInDays, checkInStore, openDays, questionKeys, questions, summary } from "../src/utils/check-in.ts";

const now = new Date("2026-06-10T21:00");
const [today, yesterday] = openDays(now);
function device() {
  const data = {},
    owner = randomUUID();
  const kv = { read: (k) => (data[k] ? JSON.parse(data[k]) : null), write: (k, v) => (data[k] = JSON.stringify(v)) };
  // Opening again reads what was written, as after a restart.
  return { open: () => checkInStore(kv, owner, randomUUID) };
}
const ok = async ({ id, action }) => ({ id, action });
const queue = (store) => store.read().queue.map((j) => j.op);
const actions = (store) => queue(store).map((x) => x.action);

test("four questions with five answers in words, and no answer shown for what is missing", () => {
  assert.equal(questionKeys.length, 4);
  for (const { options } of Object.values(questions)) assert.equal(new Set(options).size, 5);
  const row = { id: "x", day: today, energy: 4, fatigue: null, stress: 1, recovery: null };
  assert.equal(summary(row), "Disposição: alta · Estresse: nenhum");
  const days = checkInDays([row, { ...row, day: "2026-05-01" }], now);
  assert.deepEqual([days.length, days[0].row, days[1], days[7].day], [8, row, { day: yesterday, row: null }, "2026-05-01"]);
});
test("nothing without authorization; only today and yesterday; offline answers survive a restart", () => {
  const { open } = device();
  let store = open();
  assert.throws(() => store.answer(today, "energy", 3, now), /Autorize/);
  store.accept();
  for (const day of ["2026-06-08", "2026-06-11"]) assert.throws(() => store.answer(day, "energy", 3, now), /hoje ou ontem/);
  store.answer(today, "energy", 3, now);
  store.answer(today, "stress", 2, now);
  store.answer(yesterday, "energy", 5, now);
  store = open();
  assert.deepEqual(store.read().rows.map((x) => [x.day, x.energy, x.stress]), [[today, 3, 2], [yesterday, 5, null]]);
  assert.deepEqual(actions(store), ["accept", "add", "add"]);
  assert.deepEqual(Object.keys(queue(store)[1].answers), ["energy", "stress"]);
});
test("a day answered just before midnight can still be finished after it", () => {
  const store = device().open(),
    after = new Date("2026-06-11T00:05");
  store.accept();
  store.answer(today, "energy", 3, now);
  store.answer(today, "fatigue", 1, after);
  assert.deepEqual([store.on(today).energy, store.on(today).fatigue], [3, 1]);
});
test("joined requests keep the time of each answer", () => {
  const store = device().open(),
    later = new Date(now.getTime() + 60000);
  store.accept();
  store.answer(today, "energy", 3, now);
  store.answer(today, "stress", 2, later);
  store.answer(today, "stress", 2, new Date(later.getTime() + 60000));
  const { answers } = queue(store)[1];
  assert.deepEqual([answers.energy.at, answers.stress.at], [now.toISOString(), later.toISOString()]);
});
test("after a lost answer the change goes in a new request; clearing everything deletes the day", async () => {
  const { open } = device();
  let store = open();
  store.accept();
  store.answer(today, "energy", 3, now);
  await assert.rejects(store.drain(async (op) => {
    if (op.action === "add") throw Error("lost");
    return ok(op);
  }));
  store = open();
  store.answer(today, "energy", 4, now);
  assert.deepEqual(actions(store), ["add", "edit"]);
  const [first, second] = queue(store);
  assert.deepEqual([first.answers.energy.value, second.answers.energy.value], [3, 4]);
  assert.notEqual(first.salt, second.salt);
  store.answer(today, "energy", null, now);
  assert.equal(store.on(today), undefined);
  assert.deepEqual(actions(store), ["add", "remove"]);
  assert.equal(queue(store)[1].day, today);
  assert.ok(queue(store)[1].salt && queue(store)[1].at);
  await store.drain(ok);
  assert.equal(queue(store).length, 0);
});
test("cleared before being sent, nothing about the day leaves the device", () => {
  const store = device().open();
  store.accept();
  store.answer(today, "energy", 3, now);
  store.answer(today, "energy", null, now);
  assert.deepEqual(actions(store), ["accept"]);
});
test("a refused answer waits for a decision, and withdrawal erases the device copy", async () => {
  const store = device().open();
  store.accept();
  store.answer(today, "energy", 3, now);
  await store.drain(async (op) => {
    if (op.action === "accept") return ok(op);
    throw Object.assign(Error("consent"), { code: "CONSENT_REQUIRED" });
  });
  assert.ok(store.read().refused && store.on(today).energy === 3);
  assert.throws(() => store.answer(today, "stress", 3, now), /Autorize/);
  store.accept();
  assert.deepEqual(actions(store), ["accept", "add"]);
  store.revoke(true);
  assert.deepEqual([store.read().rows.length, ...actions(store)], [0, "accept", "revoke"]);
});
test("closing the card lasts until the next day", () => {
  const { open } = device();
  open().hide(now);
  assert.equal(open().hidden(now), true);
  assert.equal(open().hidden(new Date("2026-06-11T00:01")), false);
});
