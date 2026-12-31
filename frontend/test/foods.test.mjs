import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { foods, gramsOf, mealOf, searchFoods, sourceOf, valuesOf } from "../src/utils/foods.ts";
import { dishOf, draftOf, macroKeys, mealStore } from "../src/utils/meals.ts";

const food = (id) => foods[id - 1];
const item = (id, grams) => ({ key: id, food: food(id), grams });
const macros = (x) => macroKeys.map((k) => x[k]);
const names = (query) => searchFoods(query).rows.map((x) => x.name);

test("the table has the 597 foods of the publication, with possible values", () => {
  assert.equal(foods.length, 597);
  assert.equal(new Set(foods.map((x) => x.name)).size, 597);
  for (const x of foods) {
    assert.ok(x.name === x.name.trim() && !/\s\s/.test(x.name), x.name);
    for (const k of macroKeys) assert.ok(x[k] === null || (x[k] >= 0 && x[k] <= (k === "calories" ? 900 : 100)), x.name);
  }
  // Printed on the 4th edition.
  assert.deepEqual(macros(food(3)), [128, 2.5, 28.1, 0.2]);
  assert.deepEqual(macros(food(561)), [76, 4.8, 13.6, 0.5]);
  assert.deepEqual(macros(food(410)), [159, 32, 0, 2.5]);
  assert.deepEqual(macros(food(48)), [343, 12.4, 59.6, 5.7]);
  assert.equal(food(540).name, "Feijoada");
});
test("under review or blank is not informed, trace and not applicable are zero", () => {
  assert.equal(food(458).name, "Leite, de vaca, integral");
  assert.deepEqual(macros(food(458)), [null, null, null, null]);
  assert.deepEqual(macros(food(472)), [216, null, null, null]);
  assert.deepEqual(macros(food(260)), [884, 0, 0, 100]);
  assert.equal(foods.filter((x) => x.calories === null).length, 4);
});
test("search ignores accents, order, gender and plural", () => {
  assert.equal(names("feijao preto")[0], "Feijão, preto, cozido");
  assert.equal(names("PRETO feijão")[0], "Feijão, preto, cozido");
  assert.equal(names("pão francês")[0], "Pão, trigo, francês");
  assert.ok(names("mandioca cozido").includes("Mandioca, cozida"));
  assert.ok(names("ovos fritos").includes("Ovo, de galinha, inteiro, frito"));
  assert.match(names("maçã")[0], /^Maçã/);
  assert.match(names("aipim")[0], /^Mandioca/);
  assert.match(names("peito de frango grelhado")[0], /^Frango, peito/);
  assert.match(names("fran")[0], /^Frango/);
  assert.match(names("queijo mussarela")[0], /mozarela/);
  assert.match(names("filé mignon")[0], /mignon/);
  assert.match(names("arroz")[0], /^Arroz/);
  assert.equal(names("arroz branco")[0], "Arroz, tipo 1, cozido");
  assert.equal(names("peito de frango sem pele")[0], "Frango, peito, sem pele, cozido");
});
test("without every word it says so and shows the closest", () => {
  const found = searchFoods("arroz voador");
  assert.equal(found.exact, false);
  assert.match(found.rows[0].name, /^Arroz/);
  assert.deepEqual(searchFoods("xyzw"), { exact: false, total: 0, rows: [] });
  assert.equal(searchFoods(" ").rows.length, 0);
  assert.equal(searchFoods("a").rows.length, 0);
  assert.ok(searchFoods("cru").total > searchFoods("cru").rows.length);
});
test("grams accept a comma and refuse zero, text and absurd amounts", () => {
  assert.equal(gramsOf(" 62,5 "), 62.5);
  for (const bad of ["", "0", "-1", "abc", "1,25", "5001", "1.000,5"]) assert.throws(() => gramsOf(bad), undefined, bad);
});
test("the meal adds the portions and rounds only at the end", () => {
  assert.deepEqual(mealOf([item(3, "150")]), {
    name: "Arroz, tipo 1, cozido",
    portion: "150 g",
    calories: 192,
    proteinGrams: 3.8,
    carbohydratesGrams: 42.2,
    fatGrams: 0.3,
  });
  const meal = mealOf([item(3, "150"), item(561, "100,5")]);
  assert.equal(meal.name, "Arroz, tipo 1, cozido (150 g) + Feijão, carioca, cozido (100,5 g)");
  assert.equal(meal.portion, "250,5 g no total");
  assert.deepEqual(macros(meal), [268, 8.6, 55.8, 0.8]);
  assert.throws(() => mealOf([]));
  assert.throws(() => mealOf([item(3, "")]), /^Error: Arroz, tipo 1, cozido: use/);
});
test("one food without values leaves the meal without them, never as zero", () => {
  assert.deepEqual(macros(valuesOf([{ food: food(3), grams: 100 }, { food: food(458), grams: 200 }])), [null, null, null, null]);
  assert.deepEqual(macros(valuesOf([{ food: food(3), grams: 100 }, { food: food(472), grams: 50 }])), [236, null, null, null]);
});
test("the largest meal the search can build is accepted by the diary", () => {
  const longest = [...foods].sort((a, b) => b.name.length - a.name.length)[0];
  const meal = mealOf(Array.from({ length: 20 }, (_, key) => ({ key, food: longest, grams: "110,5" })));
  assert.ok(meal.name.length <= 2000);
  assert.doesNotThrow(() => dishOf(draftOf(meal, "2026-05-19 12:30")));
});
test("the origin is the table only while the values are the ones it gave", () => {
  const given = { ...mealOf([item(3, "150")]), source: "TACO" },
    { source: _, ...values } = given,
    dish = { ...values, kind: null },
    typed = { ...dish, calories: 300 };
  const row = (source, extra) => ({ ...dish, source, ...extra });
  assert.equal(sourceOf(dish, given, undefined, []), "TACO");
  assert.equal(sourceOf({ ...dish, name: "Meu arroz" }, given, undefined, []), "TACO");
  assert.equal(sourceOf(typed, given, undefined, []), "MANUAL");
  assert.equal(sourceOf(typed, null, row("TACO"), []), "MANUAL");
  assert.equal(sourceOf({ ...dish, name: "x" }, null, row("TACO"), []), "TACO");
  assert.equal(sourceOf(dish, null, undefined, [row("TACO")]), "TACO", "repeating keeps it");
  assert.equal(sourceOf(dish, null, undefined, [row("MANUAL")]), "MANUAL");
  // Corrected estimates stay estimates, unless the table replaced the values.
  assert.equal(sourceOf(typed, null, row("TEXT"), []), undefined);
  assert.equal(sourceOf(dish, given, row("TEXT", { calories: 1 }), []), "TACO");
  const nothing = { ...dish, calories: null, proteinGrams: null, carbohydratesGrams: null, fatGrams: null };
  assert.equal(sourceOf(nothing, { ...nothing, source: "TACO" }, undefined, []), "MANUAL");
  const mixed = { ...given, source: "MIXED" };
  assert.equal(sourceOf(dish, mixed, undefined, []), "MIXED");
  assert.equal(sourceOf(dish, null, undefined, [row("OPEN_FOOD_FACTS")]), "OPEN_FOOD_FACTS");
});
test("the origin reaches the queue and survives corrections", async () => {
  const data = {};
  const store = mealStore(
    { read: (k) => (k in data ? JSON.parse(data[k]) : null), write: (k, v) => (data[k] = JSON.stringify(v)) },
    "owner",
    randomUUID,
  );
  const dish = { ...mealOf([item(3, "150")]), kind: null },
    at = "2026-05-19T15:00:00.000Z",
    sent = [];
  const send = async (op) => (sent.push([op.action, op.source]), { id: op.id, action: op.action });
  store.add(dish, at, "TACO");
  const id = store.read().rows[0].id;
  store.edit(id, { ...dish, name: "x" }, at);
  assert.equal(store.read().rows[0].source, "TACO");
  await store.drain(send);
  store.edit(id, { ...dish, calories: 1 }, at, "MANUAL");
  assert.equal(store.read().rows[0].source, "MANUAL");
  await store.drain(send);
  assert.deepEqual(sent, [["add", "TACO"], ["edit", "MANUAL"]]);
});
