import { test } from "node:test";
import assert from "node:assert/strict";
import { fromPanel, ownsBack, parentOf, tabOf } from "../src/utils/navigation.ts";
import { todaySections } from "../src/utils/today.ts";

const now = new Date("2026-06-10T21:00"); // A Wednesday.
const none = {
  sessions: [], workoutsKnown: true, plan: null, sleep: [], sleepKnown: true, checkInKnown: true, meals: [], water: [], diaryKnown: true,
};
const parts = (extra = {}) => Object.fromEntries(todaySections({ ...none, ...extra }, now).map((x) => [x.part, x]));
const session = (at, { minutes = 50, done = 3, ended = true, conflict } = {}) => ({
  revision: 1,
  conflict,
  run: {
    id: at + minutes, name: "Treino A", started: +new Date(at), ended: ended ? +new Date(at) + minutes * 60000 : null, pausedMs: 0,
    items: [{ targets: [], sets: Array.from({ length: 3 }, (_, i) => ({ done: i < done })) }],
  },
});
const night = (slept, woke, extra = {}) => ({
  id: slept, source: "MANUAL", sleptAt: new Date(slept).toISOString(), wokeAt: new Date(woke).toISOString(),
  sleptOffset: -new Date(slept).getTimezoneOffset(), wokeOffset: -new Date(woke).getTimezoneOffset(),
  awakeMinutes: null, quality: null, ...extra,
});
const meal = (extra) => ({
  id: "m", name: "Almoço", kind: null, portion: null, source: "MANUAL", edited: false, consumedAt: now.toISOString(),
  calories: null, proteinGrams: null, carbohydratesGrams: null, fatGrams: null, ...extra,
});

test("an empty day is not recorded, and a device that never read the account does not say so", () => {
  for (const x of Object.values(parts())) assert.deepEqual([x.state, x.value, x.origin], ["none", "Não registrado", undefined]);
  const unread = parts({ workoutsKnown: false, sleepKnown: false, checkInKnown: false, diaryKnown: false });
  for (const x of Object.values(unread)) assert.equal(x.state, "unread");
});
test("workout: only today and with sets done, open sessions first, and the plan when nothing was done", () => {
  const done = parts({ sessions: [session("2026-06-10T18:00"), session("2026-06-09T23:59"), session("2026-06-10T08:00", { done: 0 })] }).workout;
  assert.deepEqual([done.value, done.details], ["1 treino feito", ["Treino A · 50 min · 3 séries"]]);
  const open = parts({ sessions: [session("2026-06-09T23:00", { ended: false }), session("2026-06-10T18:00", { minutes: 0.5, done: 1 })] }).workout;
  assert.deepEqual([open.value, open.details], ["Em andamento", ["Treino A · aberto", "Treino A · menos de 1 min · 1 série"]]);
  const plan = (weekdays) => ({ archivedAt: null, workouts: [{ name: "Pernas", weekdays }] });
  assert.deepEqual(parts({ plan: plan([3]) }).workout.details, ["Na ficha hoje: Pernas"]);
  assert.deepEqual(parts({ plan: plan([4]) }).workout.details, ["Dia sem treino na ficha"]);
  assert.deepEqual(parts({ plan: undefined }).workout.details, []);
});
test("sleep: naps add up on the day of waking, and overlapping records have no total", () => {
  const rows = [night("2026-06-09T23:00", "2026-06-10T06:30", { quality: 4 }), night("2026-06-10T14:00", "2026-06-10T14:30")];
  const sleep = parts({ sleep: [...rows, night("2026-06-08T23:00", "2026-06-09T06:00")] }).sleep;
  assert.deepEqual([sleep.value, sleep.details.length, sleep.origin], ["8 h", 2, "Informado por você"]);
  assert.match(sleep.details[0], /Qualidade: boa/);
  const clash = parts({ sleep: [rows[0], night("2026-06-10T01:00", "2026-06-10T07:00")] }).sleep;
  assert.equal(clash.value, "Registros sobrepostos");
  assert.notEqual(parts({ sleep: [night("2026-06-09T23:00", "2026-06-10T06:00", { source: "X" })] }).sleep.origin, "Informado por você");
});
test("check-in shows the words answered and nothing for the others", () => {
  const { checkIn } = parts({ checkIn: { id: "x", day: "2026-06-10", energy: 4, fatigue: null, stress: 1, recovery: null } });
  assert.deepEqual([checkIn.value, checkIn.details], ["2 respostas", ["Disposição: alta", "Estresse: nenhum"]]);
});
test("meals and water keep the origin, point out gaps and show only the person's own goals", () => {
  const goals = { calories: 2000, proteinGrams: null, carbohydratesGrams: null, fatGrams: null, water: 2500 };
  const full = parts({
    meals: [meal({ calories: 500, proteinGrams: 30 }), meal({ source: "TACO", proteinGrams: 10 })],
    water: [{ id: "a", ml: 200, consumedAt: "" }, { id: "b", ml: 1050, consumedAt: "" }],
    goals,
  });
  assert.equal(full.meals.value, "500 kcal");
  assert.ok(full.meals.details.includes("Proteína: 40 g · Carboidratos: não informado · Gorduras: não informado"));
  assert.ok(full.meals.details.some((x) => /incompleto.*calorias/.test(x)));
  assert.ok(full.meals.details.includes("Sua meta: 2.000 kcal"));
  assert.equal(full.meals.origin, "Manual; Tabela TACO");
  assert.deepEqual([full.water.value, full.water.details], ["1.250 ml", ["Sua meta: 2.500 ml"]]);
  assert.equal(parts({ meals: [meal({})] }).meals.value, "Calorias não informadas");
  // A day without water stays without a number even when there is a goal.
  assert.equal(parts({ goals }).water.value, "Não registrado");
});
test("back returns to the panel only for what was opened from it", () => {
  assert.equal(fromPanel("panel", "sleep", false), true);
  assert.equal(fromPanel("sleep", "checkin", true), true);
  assert.equal(fromPanel("progress", "sleep", true), false);
  assert.equal(fromPanel("sleep", "nutrition", true), false);
  assert.equal(fromPanel("panel", "dashboard", true), false);
  assert.deepEqual([parentOf("sleep", true), parentOf("sleep", false), parentOf("nutrition", true)], ["panel", "progress", "panel"]);
  assert.deepEqual([parentOf("panel", false), parentOf("reminders", false), parentOf("body", false)], ["dashboard", "profile", "progress"]);
  assert.deepEqual([tabOf("panel"), tabOf("recovery"), tabOf("reminders"), tabOf("workouts")], ["dashboard", "progress", "profile", "workouts"]);
});
test("screens with their own Android back handler are left out of the general one", () => {
  assert.deepEqual(["sleep", "body", "progress", "nutrition", "panel", "checkin"].map(ownsBack), [true, true, true, false, false, false]);
});
