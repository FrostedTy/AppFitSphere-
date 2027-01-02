import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mealStore } from "../src/utils/meals.ts";
import { avoids, mealIdeas, withWords } from "../src/utils/meal-idea.ts";

const none = { calories: null, proteinGrams: null, carbohydratesGrams: null, fatGrams: null, water: null };
const dish = (name, calories, extra = {}) => ({
  id: name, name, kind: null, portion: null, calories, proteinGrams: 20, carbohydratesGrams: 30, fatGrams: 5, ...extra,
});
const meal = (name, calories, extra) => ({
  ...dish(name, calories, extra), source: "MANUAL", edited: false, consumedAt: "2026-05-10T12:00:00.000Z",
});
const goals = { ...none, calories: 2000 };
const run = (book, eaten = [], hour = 3) => mealIdeas({ rows: [], favorites: [], goals, ...book }, eaten, hour);
const names = (x) => x.ideas.map((i) => i.dish.name);

test("only meals of the person that fit, at most three, with the reason", () => {
  const rows = [meal("A", 600), meal("B", 601), meal("C", 100), meal("D", 200), meal("E", 300)];
  const x = run({ rows }, [meal("Hoje", 1400)]);
  assert.deepEqual(names(x), ["A", "C", "D"]);
  assert.deepEqual(x.ideas[0].fits, [{ key: "calories", value: 600, left: 600 }]);
  // Every goal counts, except protein, which only adds a notice.
  const more = { ...goals, carbohydratesGrams: 50, proteinGrams: 30 };
  const y = run({ rows: [meal("A", 100, { carbohydratesGrams: 21 }), meal("B", 100, { carbohydratesGrams: 20 })], goals: more }, [meal("Hoje", 500)]);
  assert.deepEqual([names(y), y.ideas[0].proteinOver], [["B"], 10]);
  assert.equal(run({ rows: [meal("A", 0.1)], goals: { ...none, calories: 1 } }, [meal("x", 0.7), meal("y", 0.2)]).status, "ok");
});
test("without goals, records or complete values it explains instead of guessing", () => {
  const rows = [meal("A", 100)];
  assert.equal(run({ rows, goals: undefined }).status, "goals");
  assert.equal(run({ rows, goals: { ...none, water: 2000, proteinGrams: 100 } }).status, "goals");
  assert.equal(run({}).status, "empty");
  assert.equal(run({ rows: [meal("A", 3000)] }).status, "none");
  const gap = run({ rows }, [meal("x", 500), meal("y", null)]);
  assert.deepEqual([gap.status, gap.keys], ["incomplete", ["calories"]]);
  // A goal already reached never turns into compensation, even when another value is missing.
  const done = run({ rows }, [meal("x", 2000), meal("y", null)]);
  assert.deepEqual([done.status, done.keys], ["reached", ["calories"]]);
});
test("with a very low goal it neither says it was reached nor that nothing fits", () => {
  const low = { rows: [meal("A", 300)], goals: { ...none, calories: 900 }, lowGoal: 1000 };
  for (const eaten of [[], [meal("x", 900)], [meal("x", 800)], [meal("x", null)]]) assert.equal(run(low, eaten).status, "low");
  for (const lowGoal of [undefined, null, 900]) assert.equal(run({ ...low, lowGoal }).status, "ok");
  assert.equal(run({ ...low, goals: { ...none, fatGrams: 50 } }).status, "ok");
});
test("a missing value is never zero: it is refused or told", () => {
  const more = { ...goals, fatGrams: 50 };
  const rows = [meal("Sem calorias", null), meal("Sem gordura", 100, { fatGrams: null }), meal("Inteira", 100)];
  const x = run({ rows, goals: more });
  assert.deepEqual(names(x), ["Inteira", "Sem gordura"]);
  assert.deepEqual(x.ideas.map((i) => i.unchecked), [[], ["fatGrams"]]);
  const day = run({ rows, goals: more }, [meal("Hoje", 100, { fatGrams: null })]);
  assert.deepEqual(day.ideas[0].unchecked, ["fatGrams"]);
  assert.deepEqual(day.ideas[0].fits.map((f) => f.key), ["calories"]);
});
test("order: not eaten today, usual meal of the hour, favorites, latest; equal meals appear once", () => {
  const rows = [meal("Hoje", 100), meal("Velha", 100), meal("Almoço", 100, { kind: "lunch" }), meal("Favorita", 100)];
  const book = { rows, favorites: [dish("Favorita", 100)] };
  assert.deepEqual(names(run(book, [rows[0]], 12)), ["Almoço", "Favorita", "Velha"]);
  assert.deepEqual(names(run(book, [rows[0]], 3)), ["Favorita", "Velha", "Almoço"]);
  const gap = meal("Sem proteína", 100, { proteinGrams: null });
  assert.deepEqual(names(run({ rows: [rows[0], gap], goals: { ...goals, proteinGrams: 90 } }, [rows[0]])), ["Sem proteína", "Hoje"]);
  assert.equal(run({ rows: [meal(null, 100)] }).status, "empty");
});
test("avoided words ignore accents, plural and gender, and do not match inside other words", () => {
  const hit = (name, word, portion = null) => avoids({ name, portion }, [word]);
  for (const [name, word] of [
    ["Risoto de CAMARAO", "camarão"], ["Camarões ao alho", "camarão"], ["Espeto de camarão", "Camarões"], ["Pães de queijo", "pão"],
    ["Bolo de nozes", "noz"], ["Ovos mexidos", "ovo"], ["Amendoins", "amendoim"], ["Porca assada", "porco"], ["Aipim frito", "mandioca"],
    ["Mandiocas", "macaxeira"], ["Arroz com frutos do mar", "fruto do mar"], ["Pastéis", "pastel"], ["Leites", "leite"], ["Mamões", "mamão"],
  ]) assert.ok(hit(name, word), name + " / " + word);
  assert.ok(hit("Salada", "atum", "1 lata de atum"));
  for (const [name, word] of [
    ["Alimento novo", "ovo"], ["Melancia", "mel"], ["Arroz do mar", "frutos do mar"], ["Frango", "camarão"], ["Arroz", "!!"],
  ]) assert.ok(!hit(name, word), name + " / " + word);
  const x = run({ rows: [meal("Camarões", 100), meal("Frango", 100)], favorites: [dish("Camarao", 50)], avoid: ["camarão"] });
  assert.deepEqual([names(x), x.avoided], [["Frango"], 2]);
  const all = run({ rows: [meal("Camarões", 100)], avoid: ["camarão"] });
  assert.deepEqual([all.status, all.avoided], ["none", 1]);
});
test("typed words are split, deduplicated and limited like in the server", () => {
  assert.deepEqual(withWords(["Leite"], " camarão,  frutos  do mar ; LEITE"), ["Leite", "camarão", "frutos do mar"]);
  for (const bad of ["", "leite", "!!", "x".repeat(41)]) assert.throws(() => withWords(["Leite"], bad), undefined, bad);
  const full = Array.from({ length: 30 }, (_, i) => "p" + i);
  assert.throws(() => withWords(full, "outra"), /Limite/);
});
test("avoided words work offline, keep only the latest decision and wait for a server that knows them", async () => {
  const data = {};
  const db = mealStore(
    { read: (k) => (data[k] ? JSON.parse(data[k]) : null), write: (k, v) => (data[k] = JSON.stringify(v)) }, "o", randomUUID,
  );
  const load = (avoid) => async () => ({ meals: [], favorites: [], water: [], goals: none, analysis: false, avoid });
  await db.pull(load(undefined));
  assert.throws(() => db.setAvoid(["leite"]), /Conecte-se/);
  await db.pull(load(["ovo"]));
  assert.deepEqual(db.read().avoid, ["ovo"]);
  db.setAvoid(["ovo"]);
  assert.equal(db.read().queue.length, 0);
  db.setAvoid(["ovo", "leite"]);
  db.setAvoid([]);
  const { queue } = db.read();
  assert.deepEqual(queue.map(({ op }) => [op.action, op.words]), [["avoid", []]]);
  assert.match(queue[0].op.salt, /^[0-9a-f-]{36}$/);
  await db.drain(async ({ id, action }) => ({ id, action }));
  assert.deepEqual([db.read().queue, db.read().avoid], [[], []]);
});
