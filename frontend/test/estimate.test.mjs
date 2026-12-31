import { test } from "node:test";
import assert from "node:assert/strict";
import { isAi, untouched, validEstimate, withEstimate } from "../src/utils/estimate.ts";
import { adjustedFrom, foods, mealOf, originOf, sourceOf } from "../src/utils/foods.ts";
import { mealStore, origin } from "../src/utils/meals.ts";

const rice = { name: "Arroz branco", grams: 150, calories: 128, proteinGrams: 2.5, carbohydratesGrams: 28.1, fatGrams: 0.2 };
const sauce = { name: "Molho", grams: null, calories: null, proteinGrams: null, carbohydratesGrams: null, fatGrams: null };
const answer = (...items) => ({ items, left: 9, simulated: false });
const at = "2026-05-19T12:00:00.000Z";
const store = () => {
  const data = {};
  let n = 0;
  return mealStore({ read: (k) => (data[k] ? structuredClone(data[k]) : null), write: (k, v) => void (data[k] = structuredClone(v)) }, "me", () => "id-" + ++n);
};

test("an answer in another shape is refused", () => {
  assert.ok(validEstimate(answer(rice, sauce)) && validEstimate(answer()));
  for (const bad of [undefined, {}, { items: [] }, answer(null), answer({ ...rice, name: "" }), answer({ ...rice, calories: "128" }), answer({ ...rice, grams: -1 }), answer({ ...rice, fatGrams: undefined })])
    assert.ok(!validEstimate(bad), JSON.stringify(bad));
});
test("the draft can be corrected, and a missing quantity is asked instead of guessed", () => {
  const items = withEstimate([], answer(rice, sauce), true);
  assert.deepEqual(items.map((x) => [x.food.source, x.grams]), [["IMAGE", "150"], ["IMAGE", ""]]);
  assert.throws(() => mealOf(items), /^Error: Molho: /);
  assert.equal(untouched(items), null);
  const [only] = items;
  assert.deepEqual([mealOf([only]).calories, mealOf([{ ...only, grams: "75" }]).calories], [192, 96]);
  assert.equal(mealOf([only, { ...items[1], grams: "30" }]).calories, null, "unknown never becomes zero");
});
test("a new estimate replaces the previous one and keeps the foods chosen by the person", () => {
  const chosen = { key: 1, food: foods[2], grams: "100" };
  const once = withEstimate([chosen], answer(rice, sauce), false),
    twice = withEstimate(once, answer(rice), false);
  assert.deepEqual(twice.map((x) => isAi(x.food)), [false, true]);
  assert.equal(new Set(twice.map((x) => x.key)).size, 2);
  assert.equal(originOf(twice), "TEXT", "one estimated food makes the total an estimate");
  assert.equal(originOf([chosen]), "TACO");
});
test("the origin says when the estimate was changed", () => {
  const items = withEstimate([], answer(rice), false),
    base = untouched(items),
    given = { ...mealOf(items), source: "TEXT" },
    { source: _, ...values } = given,
    dish = { ...values, kind: null };
  assert.equal(sourceOf(dish, given, undefined, []), "TEXT");
  assert.equal(adjustedFrom(dish, base, []), false);
  const fixed = { ...dish, calories: 300 };
  assert.equal(sourceOf(fixed, given, undefined, []), "TEXT");
  assert.equal(adjustedFrom(fixed, base, []), true);
  assert.equal(adjustedFrom(dish, null, []), true, "the person informed a quantity");
  // Repeating an earlier estimate keeps what was known about it.
  for (const edited of [true, false]) {
    const rows = [{ ...dish, source: "TEXT", edited }];
    assert.equal(sourceOf(dish, null, undefined, rows), "TEXT");
    assert.equal(adjustedFrom(dish, undefined, rows), edited);
  }
});
test("the diary records and sends the change made before saving", async () => {
  const meals = store(),
    { source: _, ...dish } = { ...mealOf(withEstimate([], answer(rice), false)), kind: null };
  meals.add(dish, at, "TEXT");
  const id = meals.add(dish, at, "IMAGE", true);
  const [plain, changed] = meals.read().queue.map((x) => x.op);
  assert.ok(!("at" in plain) && changed.at);
  const label = (x) => origin(meals.read().rows.find((y) => y.id === x));
  assert.deepEqual([label(plain.id), label(id)], ["Estimativa por IA", "Estimativa por IA, corrigida por você"]);
  // Corrected before being sent: still one request, now marked as changed.
  meals.edit(plain.id, { ...dish, calories: 10 }, at);
  assert.equal(meals.read().queue.length, 2);
  assert.ok(meals.read().queue[0].op.at);
  assert.equal(label(plain.id), "Estimativa por IA, corrigida por você");
  // A manual meal does not carry the mark.
  const own = meals.add(dish, at);
  meals.edit(own, { ...dish, calories: 11 }, at);
  assert.ok(!("at" in meals.read().queue[2].op));
});
