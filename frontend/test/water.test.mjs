import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { asksAboutGoal, dayOf, goalsDraft, goalsOf, lowGoalNotice, mealStore, volumeOf } from "../src/utils/meals.ts";
import {
  buildReminderPlan,
  checkInNotificationContent,
  cloneDefaultReminderSettings,
  readStoredReminders,
  validateReminderSettings,
} from "../src/utils/reminder-settings.ts";

const none = { calories: null, proteinGrams: null, carbohydratesGrams: null, fatGrams: null, water: null };
const at = "2026-05-19T15:00:00.000Z",
  day = dayOf(at);
const ack = async ({ id, action }) => ({ id, action });
function open(start) {
  const data = start ? { meals8: JSON.stringify(start) } : {};
  return mealStore(
    { read: (k) => (data[k] ? JSON.parse(data[k]) : null), write: (k, v) => (data[k] = JSON.stringify(v)) },
    randomUUID(),
    randomUUID,
  );
}
const actions = (db) => db.read().queue.map((j) => j.op.action);

test("water works offline and an unsent record is corrected or removed in place", async () => {
  const db = open();
  db.drink(200, at);
  const [{ id }] = db.waterOn(day);
  db.correctWater(id, 300, at);
  assert.deepEqual(db.waterOn(day), [{ id, ml: 300, consumedAt: at }]);
  assert.deepEqual(actions(db), ["drink"]);
  assert.equal(db.read().queue[0].op.ml, 300);
  db.undrink(id);
  assert.deepEqual([db.waterOn(day), actions(db)], [[], []]);
});
test("water already sent, or maybe sent, is replaced without duplicating", async () => {
  const db = open();
  db.drink(200, at);
  await assert.rejects(db.drain(async () => { throw Error("sem resposta"); }));
  const [{ id }] = db.waterOn(day);
  db.correctWater(id, 250, at);
  assert.deepEqual(actions(db), ["drink", "undrink", "drink"]);
  const server = new Map();
  await db.drain(async (op) => {
    if (op.action === "drink") server.set(op.id, op.ml);
    else server.delete(op.id);
    return ack(op);
  });
  assert.deepEqual([...server.values()], [250]);
  assert.deepEqual([...server.keys()], db.waterOn(day).map((x) => x.id));
  db.correctWater([...server.keys()][0], 250, at);
  assert.deepEqual(actions(db), []);
});
test("goals: only the latest unsent decision is kept and equal goals send nothing", () => {
  const db = open();
  db.setGoals({ ...none, water: 1500 });
  db.setGoals({ ...none, water: 1800 });
  assert.deepEqual(actions(db), ["goals"]);
  assert.equal(db.read().queue[0].op.water, 1800);
  db.setGoals({ ...none, water: 1800 });
  assert.equal(db.read().queue.length, 1);
});
test("a very low calorie goal asks once more, only when it changed and only with a limit", async () => {
  const saved = { ...none, calories: 2000, water: 1500 },
    asks = (calories, limit = 1000, from = saved) => asksAboutGoal({ ...goalsDraft(from), calories }, from, limit);
  assert.deepEqual(["999", " 1 ", "1000", "2000", "", "0", "abc", "900,5"].map((x) => asks(x)), [true, true, false, false, false, false, false, false]);
  for (const limit of [null, undefined]) assert.equal(asksAboutGoal({ ...goalsDraft(saved), calories: "1" }, saved, limit), false);
  const low = { ...saved, calories: 900 };
  // Changing only the water of someone with a low goal does not ask again.
  assert.deepEqual([asks("900", 1000, low), asks("901", 1000, low)], [false, true]);
  assert.ok(!/\d/.test(lowGoalNotice));
  // The limit is kept for when there is no connection.
  const db = open(),
    load = (extra) => async () => ({ meals: [], favorites: [], water: [], goals: saved, analysis: false, ...extra });
  await db.pull(load({ lowGoal: 1000 }));
  assert.equal(db.read().lowGoal, 1000);
  db.setGoals(low);
  assert.deepEqual([db.read().lowGoal, Object.keys(db.read().queue[0].op).includes("lowGoal")], [1000, false]);
});
test("goals are optional, never filled in, and refuse what the server refuses", () => {
  const empty = goalsDraft(none);
  assert.deepEqual(goalsOf(empty), none);
  assert.deepEqual(goalsOf({ ...empty, proteinGrams: "120,5", calories: "2000" }), { ...none, proteinGrams: 120.5, calories: 2000 });
  for (const bad of [{ calories: "0" }, { calories: "10,5" }, { water: "20001" }, { fatGrams: "1,234" }, { water: "1.500" }])
    assert.throws(() => goalsOf({ ...empty, ...bad }));
  for (const bad of ["", "0", "1,5", "10001", "-1"]) assert.throws(() => volumeOf(bad));
  assert.equal(volumeOf(" 350 "), 350);
});
test("reading the account updates water and goals, also in a copy saved before they existed", async () => {
  const db = open({ rows: [], favorites: [], queue: [], version: 3, days: [] });
  assert.deepEqual(db.waterOn(day), []);
  assert.equal(db.read().goals, undefined);
  const water = [{ id: randomUUID(), ml: 200, consumedAt: at }];
  const load = async () => ({ meals: [], favorites: [], water, goals: { ...none, water: 1800 }, analysis: false });
  await db.pull(load, undefined, day);
  assert.deepEqual([db.waterOn(day), db.read().goals.water], [water, 1800]);
  // A change made while reading wins over the older answer.
  await db.pull(async () => (db.drink(500, at), load()), undefined, day);
  assert.equal(db.waterOn(day).length, 2);
});
test("reminders saved before water stay valid, with water off", () => {
  const { water, ...old } = cloneDefaultReminderSettings();
  old.meals.lunch = { enabled: true, hour: 13, minute: 15 };
  const read = readStoredReminders(old);
  assert.deepEqual([read.meals.lunch, read.water.enabled], [old.meals.lunch, false]);
  assert.deepEqual(buildReminderPlan(read).map((x) => x.key), ["meal-lunch"]);
  assert.equal(readStoredReminders(null).meals.lunch.enabled, false);
  assert.equal(read.checkIn.enabled, false);
});
test("check-in reminder: once a day, off by default and without private content", () => {
  const settings = cloneDefaultReminderSettings();
  assert.deepEqual(buildReminderPlan(settings), []);
  settings.checkIn = { enabled: true, hour: 21, minute: 5 };
  assert.deepEqual(buildReminderPlan(settings), [{ key: "check-in", kind: "checkIn", hour: 21, minute: 5 }]);
  assert.equal(validateReminderSettings({ ...settings, checkIn: { enabled: true, hour: 24, minute: 0 } }), false);
  assert.doesNotMatch(Object.values(checkInNotificationContent).join(" "), /cansaço|estresse|disposição|recupera/i);
});
test("water reminders repeat inside the chosen period only", () => {
  const settings = cloneDefaultReminderSettings();
  settings.water = { enabled: true, hour: 9, minute: 30, endHour: 15, endMinute: 0, every: 2 };
  assert.deepEqual(buildReminderPlan(settings).map((x) => [x.kind, x.hour, x.minute]), [["water", 9, 30], ["water", 11, 30], ["water", 13, 30]]);
  assert.equal(validateReminderSettings(settings), true);
  for (const bad of [{ every: 0 }, { every: 0.5 }, { endHour: 8 }, { endHour: 24 }])
    assert.equal(validateReminderSettings({ ...settings, water: { ...settings.water, ...bad } }), false);
});
