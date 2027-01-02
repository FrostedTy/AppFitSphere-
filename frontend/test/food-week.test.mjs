import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { dayOf, mealStore, shiftDay, startOf } from "../src/utils/meals.ts";
import { foodWeek } from "../src/utils/food-week.ts";

const today = "2026-05-20";
const noon = (day) => new Date(day + "T12:00").toISOString();
const ago = (n) => shiftDay(today, -n);
const meal = (day, extra = {}) => ({
  id: randomUUID(), name: "x", kind: null, portion: null, source: "MANUAL", edited: false, consumedAt: noon(day),
  calories: 2000, proteinGrams: 100, carbohydratesGrams: 200, fatGrams: 50, ...extra,
});
const none = { calories: null, proteinGrams: null, carbohydratesGrams: null, fatGrams: null, water: null };
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => ago(from + i));
// One meal a day, all marked.
const diary = (days, extra, more) => ({ rows: days.map((d) => meal(d, extra)), completeDays: [...days], ...more });

test("only marked days with meals enter, and each average tells how many", () => {
  const days = range(1, 4);
  const book = diary(days);
  book.rows.push(meal(ago(5), { calories: 9000 }));
  book.completeDays.push(ago(6));
  book.rows.push(meal(ago(1), { calories: 400 }));
  const { week } = foodWeek(book, today);
  assert.deepEqual(week.days, [...days].reverse());
  assert.deepEqual(week.values.calories, { mean: 2100, days: 4 });
  assert.equal(foodWeek({ rows: book.rows }, today).week.days.length, 0);
});
test("a missing value removes the day from that average only and is never zero", () => {
  const book = diary(range(1, 5));
  book.rows.push(meal(ago(1), { calories: 500, proteinGrams: null }));
  let { values } = foodWeek(book, today).week;
  assert.deepEqual(values.proteinGrams, { mean: 100, days: 4 });
  assert.deepEqual(values.calories, { mean: 2100, days: 5 });
  book.rows.push(meal(ago(2), { calories: 0, proteinGrams: null }));
  ({ values } = foodWeek(book, today).week);
  assert.deepEqual(values.proteinGrams, { mean: null, days: 3 });
  assert.equal(values.calories.mean, 2100);
});
test("fewer than four complete days are shown and not compared", () => {
  const { week, month } = foodWeek(diary([...range(1, 3), ago(20)]), today);
  assert.deepEqual([week.days.length, week.values.calories.mean], [3, null]);
  assert.deepEqual([month.days.length, month.values.calories.mean], [4, 2000]);
});
test("today counts only after it is marked", () => {
  const open = foodWeek(diary(range(1, 7)), today).week.days;
  assert.deepEqual([open[0], open.at(-1), open.length], [ago(7), ago(1), 7]);
  const closed = foodWeek(diary(range(0, 7)), today).week.days;
  assert.deepEqual([closed[0], closed.at(-1), closed.length], [ago(6), today, 7]);
});
const goals = { ...none, calories: 2000 };
const keys = (book, choice, day = today) => foodWeek(book, day, choice).review.map((x) => x.key);
test("the review needs more than 15 percent, two weeks in a row and the same side", () => {
  const two = range(1, 14);
  const at = (calories) => keys(diary(two, { calories }, { goals }));
  assert.deepEqual([at(1700), at(2300), at(1699), at(2301)], [[], [], ["calories"], ["calories"]]);
  const mixed = (old) => {
    const rows = two.map((d, i) => meal(d, { calories: i < 7 ? 1500 : old }));
    return keys({ rows, completeDays: two, goals });
  };
  assert.deepEqual([mixed(1500), mixed(2000), mixed(2600)], [["calories"], [], []]);
  // Three days in the older week are not enough.
  assert.deepEqual(keys(diary([...range(1, 7), ...range(8, 10)], { calories: 1000 }, { goals })), []);
  assert.deepEqual(keys(diary([...range(1, 4), ...range(8, 11)], { calories: 1000 }, { goals })), ["calories"]);
  // Without a goal there is nothing to compare, and water is not food.
  assert.deepEqual(keys(diary(two, { calories: 1000 }, { goals: { ...none, water: 9000 } })), []);
  const both = foodWeek(diary(two, { calories: 1000 }, { goals: { ...goals, proteinGrams: 200 } }), today).review;
  assert.deepEqual(both, [{ key: "calories", mean: 1000, goal: 2000 }, { key: "proteinGrams", mean: 100, goal: 200 }]);
});
test("the review respects the answer of the person and waits two weeks for a new goal", () => {
  const book = (goalsAt) => diary(range(1, 14), { calories: 1000 }, { goals, goalsAt });
  assert.deepEqual(keys(book(), { off: true }), []);
  assert.deepEqual(keys(book(), { until: shiftDay(today, 1) }), []);
  assert.deepEqual(keys(book(), { until: today }), ["calories"]);
  assert.deepEqual(keys(book(noon(ago(13)))), []);
  assert.deepEqual(keys(book(noon(ago(14)))), ["calories"]);
});

const ack = async ({ id, action }) => ({ id, action });
function open() {
  const data = {};
  return mealStore(
    { read: (k) => (data[k] ? JSON.parse(data[k]) : null), write: (k, v) => (data[k] = JSON.stringify(v)) },
    randomUUID(),
    randomUUID,
  );
}
const answer = (completeDays, goalsAt = null) => async () =>
  ({ meals: [], favorites: [], water: [], goals: none, goalsAt, analysis: false, completeDays });
const ops = (db) => db.read().queue.map(({ op }) => [op.action, op.day, op.complete]);
test("marking works offline, never duplicates and undoing before sending leaves nothing", async () => {
  const db = open();
  // A server that does not know the feature must never receive the mark.
  await db.pull(answer(undefined), undefined, today);
  assert.equal(db.read().completeDays, undefined);
  assert.throws(() => db.markDay(today, true), /Conecte-se/);
  await db.pull(answer([]), undefined, today);
  db.markDay(today, true);
  db.markDay(today, true);
  assert.deepEqual([db.read().completeDays, ops(db)], [[today], [["day", today, true]]]);
  db.markDay(today, false);
  assert.deepEqual([db.read().completeDays, ops(db)], [[], []]);
  db.markDay(today, true);
  // The request may have been applied, so unmarking needs its own.
  await assert.rejects(db.drain(async () => { throw Error("offline"); }));
  db.markDay(today, false);
  assert.deepEqual(ops(db), [["day", today, true], ["day", today, false]]);
  db.markDay(today, true);
  assert.deepEqual([db.read().completeDays, ops(db)], [[today], [["day", today, true]]]);
  await db.drain(ack);
  assert.deepEqual([db.read().completeDays, ops(db)], [[today], []]);
  assert.equal(dayOf(startOf(today)), today);
});
test("reading the account replaces only the days asked for", async () => {
  const db = open();
  await db.pull(answer([ago(61), ago(60), ago(1)]), undefined, today);
  assert.deepEqual(db.read().completeDays, [ago(60), ago(1)]);
  await db.pull(answer([ago(91), ago(90), ago(89)]), ago(90), today);
  assert.deepEqual(db.read().completeDays, [ago(90), ago(60), ago(1)]);
  await db.pull(answer([ago(2)], noon(ago(3))), undefined, today);
  assert.deepEqual([db.read().completeDays, db.read().goalsAt], [[ago(90), ago(2)], noon(ago(3))]);
  db.setGoals({ ...none, calories: 2000 });
  assert.equal(dayOf(db.read().goalsAt), dayOf(new Date()));
});
