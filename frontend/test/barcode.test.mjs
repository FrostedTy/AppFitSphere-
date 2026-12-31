import { test } from "node:test";
import assert from "node:assert/strict";
import { barcodeOf, foodOf, isProduct, lookupMessages } from "../src/utils/barcode.ts";
import { foods, mealOf, originOf } from "../src/utils/foods.ts";
import { origin } from "../src/utils/meals.ts";

const product = {
  code: "7891000100103", name: "Leite condensado, Moça", unit: "g", serving: 20,
  calories: 325, proteinGrams: 7, carbohydratesGrams: 55, fatGrams: 8,
};
const juice = { ...product, code: "96385074", name: "Suco", unit: "ml", serving: null, calories: 45, fatGrams: null };
const item = (food, grams, key = 1) => ({ key, food, grams });

test("a mistyped number is caught before any request", () => {
  assert.equal(barcodeOf(" 7891000100103 "), "7891000100103");
  assert.equal(barcodeOf("789-1000-100103"), "7891000100103");
  assert.equal(barcodeOf("96385074"), "96385074");
  assert.equal(barcodeOf("036000291452"), "036000291452");
  for (const bad of ["", "123", "7891000100104", "78910001001x3", "789100010010345"]) assert.throws(() => barcodeOf(bad), undefined, bad);
});
test("an answer in another shape is refused", () => {
  assert.ok(isProduct(product) && isProduct(juice));
  for (const bad of [undefined, { ...product, name: 1 }, { ...product, unit: "kg" }, { ...product, calories: "325" }, { ...product, fatGrams: undefined }])
    assert.ok(!isProduct(bad));
  assert.ok(Object.values(lookupMessages).every((x) => x.length > 20));
});
test("products count by package, in grams or milliliters, and keep their credit", () => {
  const milk = foodOf(product), drink = foodOf(juice), rice = foods[2];
  assert.deepEqual(mealOf([item(milk, "20")]), {
    name: "Leite condensado, Moça", portion: "20 g", calories: 65, proteinGrams: 1.4, carbohydratesGrams: 11, fatGrams: 1.6,
  });
  assert.equal(mealOf([item(drink, "200")]).portion, "200 ml");
  const both = mealOf([item(rice, "150"), item(drink, "200", 2)]);
  assert.equal(both.portion, "150 g e 200 ml no total");
  assert.equal(both.name, "Arroz, tipo 1, cozido (150 g) + Suco (200 ml)");
  assert.deepEqual([both.calories, both.fatGrams], [282, null]);
  assert.equal(originOf([item(rice, "1")]), "TACO");
  assert.equal(originOf([item(milk, "1")]), "OPEN_FOOD_FACTS");
  assert.equal(originOf([item(milk, "1"), item(rice, "1")]), "MIXED");
  assert.match(origin({ source: "OPEN_FOOD_FACTS", edited: false }), /Open Food Facts/);
  assert.match(origin({ source: "MIXED", edited: true }), /TACO e Open Food Facts/);
});
