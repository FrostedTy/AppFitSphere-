import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  dayOf,
  dishOf,
  draftOf,
  incomplete,
  mealStore,
  mismatch,
  momentOf,
  origin,
  recents,
  sameDish,
  shiftDay,
  startOf,
  totals,
} from "../src/utils/meals.ts";

const owner = randomUUID();
// Every read parses again, as the device storage does.
function memory() {
  const data = {};
  return { read: (k) => (k in data ? JSON.parse(data[k]) : null), write: (k, v) => (data[k] = JSON.stringify(v)) };
}
const open = (db = memory()) => mealStore(db, owner, randomUUID);
const dish = (extra = {}) => ({
  name: "Arroz e feijão",
  kind: "lunch",
  portion: "1 prato",
  calories: 400,
  proteinGrams: null,
  carbohydratesGrams: 70,
  fatGrams: 0,
  ...extra,
});
const at = "2026-05-19T15:00:00.000Z";
const ack = async ({ id, action }) => ({ id, action });
const draft = (extra = {}) => ({ ...draftOf({}, "2026-05-19 12:30"), name: "Ovo", ...extra });

test("only the name is required and an empty value is not zero", () => {
  const empty = dishOf(draft());
  assert.deepEqual(
    [empty.kind, empty.portion, empty.calories, empty.proteinGrams, empty.carbohydratesGrams, empty.fatGrams],
    [null, null, null, null, null, null],
  );
  assert.equal(dishOf(draft({ calories: "0" })).calories, 0);
  assert.equal(dishOf(draft({ calories: "72,55" })).calories, 72.55);
  for (const bad of [{ name: "  " }, { calories: "20001" }, { fatGrams: "1,234" }, { proteinGrams: "," }, { portion: "x".repeat(101) }])
    assert.throws(() => dishOf(draft(bad)));
  const saved = dish({ calories: 72.5 });
  assert.ok(sameDish(dishOf(draftOf(saved, "2026-05-19 12:30")), saved));
});
test("date and time are local, real and never in the future", () => {
  const now = +new Date("2026-05-19T12:30");
  assert.equal(momentOf(draft(), now), new Date("2026-05-19T12:30").toISOString());
  for (const bad of [{ time: "12:31" }, { date: "20/05/2026" }, { date: "31/02/2026" }, { time: "24:00" }, { time: "9:00" }, { time: "" }])
    assert.throws(() => momentOf(draft(bad), now), undefined, JSON.stringify(bad));
  assert.equal(shiftDay("2026-03-01", -1), "2026-02-28");
  assert.equal(dayOf(startOf("2026-05-19")), "2026-05-19");
});
test("totals tell what is missing instead of counting it as zero", () => {
  const sums = totals([dish(), dish({ calories: null, fatGrams: 0.1 }), dish({ fatGrams: 0.2 })]);
  assert.deepEqual(sums.calories, { sum: 800, missing: 1 });
  assert.deepEqual(sums.proteinGrams, { sum: null, missing: 3 });
  assert.deepEqual(sums.fatGrams, { sum: 0.3, missing: 0 });
  assert.equal(incomplete(sums), "Total incompleto. Há refeições sem: calorias, proteína.");
  assert.equal(incomplete(totals([])), "");
});
test("calories that do not match the macronutrients are pointed out only when all were typed", () => {
  const x = { calories: 400, proteinGrams: 20, carbohydratesGrams: 50, fatGrams: 10 };
  assert.equal(mismatch(x), null);
  assert.equal(mismatch({ ...x, calories: 900 }), 370);
  assert.equal(mismatch({ ...x, calories: 0 }), 370);
  assert.equal(mismatch({ ...x, calories: 900, fatGrams: null }), null);
  assert.equal(mismatch({ calories: 40, proteinGrams: 0, carbohydratesGrams: 0, fatGrams: 0 }), null);
});
test("origin covers manual, estimates and sources created later", () => {
  assert.equal(origin({ source: "MANUAL", edited: true }), "Manual");
  assert.equal(origin({ source: "IMAGE", edited: false }), "Estimativa por IA");
  assert.equal(origin({ source: "TEXT", edited: true }), "Estimativa por IA, corrigida por você");
  assert.equal(origin({ source: "TACO", edited: true }), "Tabela TACO");
  assert.equal(origin({ source: "LATER", edited: false }), "Outra origem");
});
test("offline changes survive a restart, a lost answer and never duplicate", async () => {
  const db = memory();
  let store = open(db);
  const id = store.add(dish(), at);
  store.edit(id, dish({ calories: 410 }), at);
  assert.equal(store.read().queue.length, 1, "an unsent record is rewritten in place");
  assert.equal(store.read().rows[0].edited, false);
  const seen = [];
  const send = async (op, key) => {
    seen.push([op.action, op.calories, key, op.owner]);
    if (seen.length === 1) throw Error("answer lost");
    return ack(op);
  };
  await assert.rejects(store.drain(send));
  store = open(db);
  // The first request may have been applied, so this correction needs its own request.
  store.edit(id, dish({ calories: 420 }), at);
  store.edit(id, dish({ calories: 430 }), at);
  await store.drain(send);
  assert.deepEqual(seen.map((x) => x.slice(0, 2)), [["add", 410], ["add", 410], ["edit", 430]]);
  assert.equal(seen[0][2], seen[1][2]);
  assert.ok(seen.every((x) => x[3] === owner));
  assert.deepEqual([store.read().queue.length, store.read().rows[0].calories, store.read().rows[0].edited], [0, 430, true]);
  store.edit(id, dish({ calories: 430 }), at);
  assert.equal(store.read().queue.length, 0, "saving without changes sends nothing");
});
test("deleting cancels what was never sent and follows what may have been", async () => {
  const store = open();
  store.remove(store.add(dish(), at));
  assert.deepEqual([store.read().rows, store.read().queue], [[], []]);
  const id = store.add(dish(), at);
  await assert.rejects(store.drain(async () => Promise.reject(Error("offline"))));
  store.edit(id, dish({ name: "x" }), at);
  store.remove(id);
  assert.deepEqual(store.read().queue.map((x) => x.op.action), ["add", "remove"]);
  assert.throws(() => store.edit(id, dish(), at));
});
test("a failed write on the device does not pretend to have saved", () => {
  const db = memory();
  const store = mealStore({ ...db, write: () => { throw Error("full"); } }, owner, randomUUID);
  assert.throws(() => store.add(dish(), at));
  assert.equal(store.read().rows.length, 0);
});
test("favorites are toggled by content and kept apart from the meal", async () => {
  const store = open();
  const id = store.add(dish(), at);
  store.toggleFavorite(dish());
  store.remove(id);
  assert.equal(store.read().favorites.length, 1);
  store.toggleFavorite(dish());
  assert.deepEqual([store.read().favorites, store.read().queue], [[], []]);
  store.toggleFavorite(dish());
  await store.drain(ack);
  store.toggleFavorite(dish());
  assert.deepEqual(store.read().queue.map((x) => x.op.action), ["unfavorite"]);
});
test("only fields known by the server are queued, even when the screen passes a whole row", () => {
  const store = open(),
    whole = row("x", at);
  store.add(whole, at);
  store.toggleFavorite(whole);
  const fields = Object.keys(dish());
  assert.deepEqual(
    store.read().queue.map(({ op }) => Object.keys(op).sort()),
    [["action", "consumedAt", "id", "source", ...fields].sort(), ["action", "id", ...fields].sort()],
  );
  assert.ok(store.read().queue.every(({ op }) => op.id !== "x"));
  assert.throws(() => store.toggleFavorite(dish({ calories: 99999999 })));
});
const remote = (meals = []) => async () => ({ meals, favorites: [], water: [], goals: null, analysis: false });
const row = (id, consumedAt, extra) => ({ ...dish(), id, consumedAt, source: "MANUAL", edited: false, ...extra });
test("reading the account replaces the period and keeps other days", async () => {
  const store = open(),
    today = "2026-05-19";
  assert.equal(store.known(today), false);
  let asked;
  await store.pull(async (range) => ((asked = range), remote([row("a", at)])()), undefined, today);
  assert.deepEqual(asked, { from: startOf("2026-03-20"), to: startOf("2026-05-21") });
  assert.ok(store.known(today) && store.known("2026-03-20") && !store.known("2026-03-19"));
  await store.pull(remote([row("old", startOf("2025-01-10"))]), "2025-01-10", today);
  assert.ok(store.known("2025-01-10") && !store.known("2025-01-11"));
  await store.pull(remote([row("b", at)]), undefined, today);
  assert.deepEqual(store.read().rows.map((x) => x.id), ["b", "old"]);
  assert.equal(store.onDay("2025-01-10").length, 1);
  // After a long absence the days in between were never read.
  await store.pull(remote(), undefined, "2026-05-25");
  assert.equal(store.known("2026-03-20"), true);
  await store.pull(remote(), undefined, "2026-12-01");
  assert.equal(store.known("2026-06-15"), false);
});
test("a reading never replaces what is waiting or was changed meanwhile", async () => {
  const store = open();
  await store.pull(async () => {
    store.add(dish(), at);
    return { meals: [], favorites: [], water: [], goals: null, analysis: true };
  });
  assert.equal(store.read().rows.length, 1);
  await store.pull(async () => assert.fail("must not read while something waits"));
  await store.drain(ack);
  assert.equal(store.read().rows.length, 1);
});
test("another account on the same device does not see the diary", () => {
  const data = memory();
  const space = (o) => ({ read: (k) => data.read(o + k), write: (k, v) => data.write(o + k, v) });
  mealStore(space("a:"), "a", randomUUID).add(dish(), at);
  assert.equal(mealStore(space("b:"), "b", randomUUID).read().rows.length, 0);
});
test("recent meals are listed once, without photo analyses that have no name", () => {
  const rows = [row("1", at), row("2", at), row("3", at, { name: null }), row("4", at, { portion: "2 pratos" })];
  assert.deepEqual(recents(rows).map((x) => x.id), ["1", "4"]);
});
test("a meal refused as invalid can be corrected or deleted, and stops holding the queue", async () => {
  const store = open();
  const invalid = async () => {
    throw Object.assign(Error("invalid"), { status: 400 });
  };
  const id = store.add(dish(), at);
  await assert.rejects(store.drain(invalid));
  store.edit(id, dish({ calories: 300 }), at);
  assert.deepEqual(store.read().queue.map((j) => [j.op.action, j.op.calories]), [["add", 300]]);
  await assert.rejects(store.drain(invalid));
  store.remove(id);
  assert.equal(store.read().queue.length, 0);
  const lost = store.add(dish(), at);
  await assert.rejects(store.drain(async () => { throw Error("offline"); }));
  store.remove(lost);
  assert.deepEqual(store.read().queue.map((j) => j.op.action), ["add", "remove"]);
});
