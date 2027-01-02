import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mealStore } from "../src/utils/meals.ts";
import { unfinished, unsent } from "../src/utils/unsent.ts";

const queue = (...items) => ({ read: () => ({ queue: items }) });
const db = (extra = {}) => ({ list: () => [], body: queue(), meals: queue(), pantry: queue(), recipes: queue(), menu: queue(), sleep: queue(), checkIn: queue(), profile: queue(), ...extra });
const run = (ended, ...pending) => ({ list: () => [{ pending, run: { ended } }] });

test("leaving warns about each kind of data waiting to be sent, alone", () => {
  assert.equal(unfinished(db()), false);
  for (const kind of ["body", "meals", "pantry", "recipes", "menu", "sleep", "checkIn", "profile"]) {
    assert.equal(unsent(db({ [kind]: queue({}) })), true, kind);
    assert.equal(unfinished(db({ [kind]: queue({}) })), true, kind);
  }
  assert.equal(unsent(db(run(1, {}))), true);
  assert.equal(unfinished(db(run(1))), false);
});
test("an open workout already sent interrupts leaving, but is not unsent data", () => {
  assert.equal(unsent(db(run(null))), false);
  assert.equal(unfinished(db(run(null))), true);
});
test("a single meal saved offline is enough, until it is sent", async () => {
  const data = {};
  const meals = mealStore(
    { read: (k) => (data[k] ? JSON.parse(data[k]) : null), write: (k, v) => (data[k] = JSON.stringify(v)) },
    randomUUID(),
    randomUUID,
  );
  const dish = { name: "Ovo", kind: null, portion: null, calories: null, proteinGrams: null, carbohydratesGrams: null, fatGrams: null };
  meals.add(dish, "2026-05-19T12:00:00.000Z");
  assert.equal(unfinished(db({ meals })), true);
  await meals.drain(async ({ id, action }) => ({ id, action }));
  assert.equal(unfinished(db({ meals })), false);
});
