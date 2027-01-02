import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { foods } from "../src/utils/foods.ts";
import { homeMatcher, usableAtHome } from "../src/utils/home-match.ts";
import { mealIdeas } from "../src/utils/meal-idea.ts";
import {
  addParts, blankRecipe, dishFor, eatenOf, findRecipes, gapsOf, ideasFrom, isSaltOrWater, lacks, partsFrom, partText, recipeDraft, recipeOf,
  recipeStore, scaled, textOf, toShop, valuesFor,
} from "../src/utils/recipes.ts";

const disk = (data = {}) => ({
  read: (k) => (data[k] ? JSON.parse(data[k]) : null),
  write: (k, v) => void (data[k] = JSON.stringify(v)),
});
const open = (data) => recipeStore(disk(data), "me", randomUUID);
const fail = (status) => Object.assign(Error("x"), { status });
const id = (name) => foods.find((x) => x.name === name).id;
const part = (name, amount, extra) => ({ name, amount, unit: amount === null ? null : "g", grams: null, foodId: null, count: "yes", ...extra });
const recipe = (extra) => ({ name: "Bolo", servings: 4, minutes: null, method: null, readyGrams: null, ingredients: [part("Farinha", 400)], ...extra });
const names = (db) => db.read().items.map((x) => x.name).sort();
// The same rules as the server.
function server() {
  const rows = new Map(), receipts = new Map();
  return {
    rows,
    send: async ({ owner, from, action, ...x }, key) => {
      if (receipts.has(key)) return receipts.get(key);
      const old = rows.get(x.id),
        conflict = old && old.rev !== x.rev && !from.includes(old.rev);
      if (!conflict) action === "put" ? rows.set(x.id, x) : rows.delete(x.id);
      const ack = { id: x.id, action, ...(conflict && { conflict }) };
      receipts.set(key, ack);
      return ack;
    },
    load: async () => ({ items: structuredClone([...rows.values()]) }),
  };
}

test("typed ingredients keep kitchen measures and fractions, without inventing a weight", () => {
  const list = (raw) => partsFrom(raw).map((x) => [x.name, x.amount, x.unit]);
  assert.deepEqual(list("500 g de arroz, 2 ovos, 1 colher de sopa de azeite, sal a gosto"), [
    ["arroz", 500, "g"], ["ovos", 2, "un"], ["azeite", 1, "tbsp"], ["sal", null, null],
  ]);
  assert.deepEqual(list("1 e 1/2 xícara (chá) de leite\n½ xícara de açúcar\n1½ colheres (sopa) cheias de manteiga\n3 dentes de alho picado\n1/4 kg de queijo"), [
    ["leite", 1.5, "cup"], ["açúcar", 0.5, "cup"], ["manteiga", 1.5, "tbsp"], ["alho picado", 3, "clove"], ["queijo", 250, "g"],
  ]);
  assert.deepEqual(list("uma xícara e meia de leite, meia cebola, meio quilo de carne, duas colheres de chá de fermento, 1 pitada de sal"), [
    ["leite", 1.5, "cup"], ["cebola", 0.5, "un"], ["carne", 500, "g"], ["fermento", 2, "tsp"], ["sal", 1, "pinch"],
  ]);
  assert.deepEqual(partsFrom("2 colheres de sopa de azeite")[0], { name: "azeite", amount: 2, unit: "tbsp", grams: null, foodId: null, count: "yes" });
  assert.deepEqual(list("colher de pau, generosa colher de sopa de mel"), [["colher de pau", null, null], ["generosa colher de sopa de mel", null, null]]);
  assert.deepEqual([partText({ amount: 1, unit: "tbsp" }), partText({ amount: 2.5, unit: "cup" }), partText({ amount: 0.5, unit: "un" }), partText({ amount: 1500, unit: "g" })], [
    "1 colher de sopa", "2,5 xícaras", "0,5 unidade", "1,5 kg",
  ]);
  assert.deepEqual(["Sal grosso", "água", "salsa", "água de coco"].map(isSaltOrWater), [true, true, false, false]);
});
test("values per portion match a sum made by hand, and a missing one is never zero", () => {
  const rice = foods.find((x) => x.name === "Arroz, tipo 1, cru"),
    oil = foods.find((x) => /^Óleo, de soja/.test(x.name));
  const full = recipe({
    readyGrams: 900,
    ingredients: [part("arroz", 300, { foodId: rice.id }), part("óleo", 2, { unit: "tbsp", grams: 16, foodId: oil.id }), part("sal", null, { count: "no" })],
  });
  const by = (key, share) => (rice[key] * 3 + oil[key] * 0.16) * share,
    near = (x, y) => assert.ok(Math.abs(x - y) <= 0.51, x + " " + y);
  for (const key of ["calories", "carbohydratesGrams", "fatGrams"]) {
    if (oil[key] === null) continue;
    near(dishFor(full, { portions: 1 })[key], by(key, 1 / 4));
    near(dishFor(full, { portions: 1.5 })[key], by(key, 1.5 / 4));
    near(dishFor(full, { grams: 300 })[key], by(key, 300 / 900));
  }
  assert.deepEqual([dishFor(full, { portions: 1 }).portion, dishFor(full, { portions: 2 }).portion, dishFor(full, { grams: 250.5 }).portion], ["1 porção", "2 porções", "250,5 g"]);
  assert.throws(() => dishFor(recipe(), { grams: 100 }), /peso/);
  const broken = { ...full, ingredients: [...full.ingredients, part("tempero", 10), part("leite", 1, { unit: "cup", foodId: rice.id })] };
  assert.deepEqual(valuesFor(broken, 1), { calories: null, proteinGrams: null, carbohydratesGrams: null, fatGrams: null });
  assert.deepEqual(gapsOf(broken), ["tempero: falta alimento da tabela", "leite: falta peso"]);
  const unknown = foods.find((x) => x.calories !== null && x.fatGrams === null);
  if (unknown) {
    const x = recipe({ ingredients: [part("x", 100, { foodId: unknown.id })] });
    assert.deepEqual([valuesFor(x, 1).fatGrams, valuesFor(x, 1).calories !== null, gapsOf(x).length], [null, true, 1]);
  }
  // Frying fat nobody measured is left out and said so.
  const fried = { ...full, ingredients: [full.ingredients[0], { ...full.ingredients[1], grams: null, count: "fry" }] };
  assert.equal(dishFor(fried, { portions: 1 }).portion, "1 porção, sem contar o óleo da fritura");
  assert.equal(lacks(fried.ingredients[1]), "");
  assert.deepEqual(ideasFrom([{ ...fried, id: "1", rev: "1" }]), []);
  assert.deepEqual(valuesFor(recipe({ ingredients: [part("sal", null, { count: "no" })] }), 1).calories, null);
  for (const bad of ["", "0", "x", "1,234", "51"]) assert.throws(() => eatenOf(bad, "portions"));
  assert.deepEqual([eatenOf("0,5", "portions"), eatenOf("350", "grams")], [{ portions: 0.5 }, { grams: 350 }]);
});
test("other amounts of people do not change the recipe, and shopping gets only what can be bought", () => {
  const x = recipe({ ingredients: [part("arroz", 500), part("ovos", 3, { unit: "un", grams: 150 }), part("azeite", 1, { unit: "tbsp" }), part("sal", null)] }),
    before = structuredClone(x),
    six = scaled(x, 6);
  assert.deepEqual(six.map((y) => [y.amount, y.grams]), [[750, null], [4.5, 225], [1.5, null], [null, null]]);
  assert.deepEqual([x, scaled(x, 4)], [before, x.ingredients]);
  assert.deepEqual(six.map(toShop), [
    { name: "arroz", amount: 750, unit: "g" }, { name: "ovos", amount: 5, unit: "un" }, { name: "azeite", amount: null, unit: null }, { name: "sal", amount: null, unit: null },
  ]);
  assert.throws(() => toShop(part("x", 200000)), /alta demais/);
  const at = { state: "have", place: "fridge", amount: null, unit: null, labelDate: null, openedOn: null, note: null, foodId: null, at: "2027-01-01T00:00:00.000Z" };
  const has = usableAtHome([{ ...at, id: "1", name: "Arroz branco" }, { ...at, id: "2", name: "Leite", labelDate: "2026-12-01" }], "2027-01-02");
  assert.deepEqual(["arroz", "leite", "sal"].map(has), [true, false, false]);
});
test("the draft goes back and forth and has the limits of the server", () => {
  const x = recipe({
    minutes: 40, method: "Misture.\nAsse.", readyGrams: 812.5,
    ingredients: [part("arroz", 1250.5), part("leite", 1000, { unit: "ml", grams: 1030, foodId: 3 }), part("ovos", 2, { unit: "un" }), part("sal", null, { count: "no" }), part("óleo", 1, { unit: "tbsp", count: "fry" })],
  });
  assert.deepEqual(recipeOf(recipeDraft(x)), x);
  const draft = { ...blankRecipe, name: " Pão ", servings: "2", parts: addParts([], partsFrom("farinha")) };
  assert.deepEqual([recipeOf(draft).name, recipeOf(draft).ingredients[0].unit], ["Pão", null]);
  for (const [bad, message] of [
    [{ name: " " }, /nome/], [{ servings: "" }, /Porções/], [{ servings: "0" }, /Porções/], [{ servings: "1,5" }, /Porções/], [{ servings: "51" }, /Porções/],
    [{ minutes: "x" }, /Tempo/], [{ ready: "0" }, /pronta/], [{ parts: [] }, /ingrediente/], [{ method: "x".repeat(4001) }, /preparo/],
    [{ parts: addParts([], Array(31).fill(part("x", 1))) }, /30/], [{ parts: [{ ...draft.parts[0], amount: "abc" }] }, /farinha, quantidade/],
    [{ parts: [{ ...draft.parts[0], name: "" }] }, /nome de cada/],
  ])
    assert.throws(() => recipeOf({ ...draft, ...bad }), message);
  const keys = addParts(addParts([], partsFrom("a, b")).slice(1), partsFrom("c, d")).map((y) => y.key);
  assert.equal(new Set(keys).size, 3);
});
test("recipes enter the meal ideas by their ingredients, without repeating a registered one", () => {
  const rice = id("Arroz, tipo 1, cozido"),
    one = { ...recipe({ name: "Risoto", servings: 1, ingredients: [part("arroz", 200, { foodId: rice }), part("camarão", null, { count: "no" }), part("queijo", null, { count: "no" })] }), id: "r", rev: "r" },
    goals = { calories: 2000, proteinGrams: null, carbohydratesGrams: null, fatGrams: null, water: null },
    dish = dishFor(one, { portions: 1 });
  const rows = [{ ...dish, kind: "lunch", id: "m", source: "TACO", edited: false, consumedAt: "2026-05-10T12:00:00.000Z" }];
  const run = (extra, home) => mealIdeas({ rows, favorites: [], goals, recipes: ideasFrom([one]), ...extra }, [], 12, home);
  const x = run();
  assert.deepEqual(x.ideas.map((y) => [y.dish.id, y.recipe, y.favorite]), [["r", true, false]]);
  const avoided = run({ avoid: ["camarão"] });
  assert.deepEqual([avoided.status, avoided.avoided], ["none", 1]);
  const item = { id: "1", state: "have", name: "arroz", place: "fridge", amount: null, unit: null, labelDate: null, openedOn: null, note: null, foodId: null, at: "x" };
  assert.deepEqual(run({}, homeMatcher([item], "2027-01-02")).ideas[0].home.found.map((y) => y.name), ["arroz"]);
  assert.deepEqual(findRecipes([one], "camaroes").map((y) => y.id), ["r"]);
  assert.deepEqual([findRecipes([one], "frango").length, findRecipes([one], "").length], [0, 1]);
  assert.match(textOf(one), /camarão/);
});
test("offline: one request with the latest text, lost answers and no false copy", async () => {
  const data = {},
    far = server(),
    db = open(data);
  const key = db.keep(recipe());
  db.keep(recipe({ name: "Bolo 2" }), db.read().items[0]);
  assert.equal(db.read().queue.length, 1);
  // Applied, but the answer never came. Then the person edits again and restarts.
  await assert.rejects(db.drain(async (op, k) => { await far.send(op, k); throw fail(undefined); }));
  const again = open(data);
  again.keep(recipe({ name: "Bolo 3" }), again.read().items[0]);
  await again.drain(far.send);
  await again.pull(far.load);
  assert.deepEqual([names(again), again.read().notice, far.rows.size, far.rows.get(key).name], [["Bolo 3"], undefined, 1, "Bolo 3"]);
  // Nothing changed, nothing to send. The account may order the fields in another way.
  again.keep({ ...recipe({ name: "Bolo 3" }), ingredients: [Object.fromEntries(Object.entries(part("Farinha", 400)).reverse())] }, again.read().items[0]);
  assert.equal(again.read().queue.length, 0);
  // Removed and undone, before and after sending.
  const [item] = again.read().items;
  again.remove(key);
  again.restore([item]);
  await again.drain(far.send);
  const [now] = again.read().items;
  again.remove(key);
  await again.drain(far.send);
  assert.equal(far.rows.size, 0);
  again.restore([now]);
  await again.drain(far.send);
  assert.deepEqual([far.rows.size, names(again)], [1, ["Bolo 3"]]);
  // Never sent: nothing goes to the account.
  const other = again.keep(recipe({ name: "Rascunho" }));
  again.remove(other);
  assert.equal(again.read().queue.length, 0);
});
test("the same recipe changed on two devices: both texts stay", async () => {
  const far = server(),
    a = open(),
    b = open();
  const key = a.keep(recipe());
  await a.drain(far.send);
  await b.pull(far.load);
  a.keep(recipe({ name: "Da Ana" }), a.read().items[0]);
  b.keep(recipe({ name: "Do celular 2" }), b.read().items[0]);
  await a.drain(far.send);
  await b.drain(far.send);
  for (const db of [a, b]) {
    await db.pull(far.load);
    assert.deepEqual(names(db), ["Da Ana", "Do celular 2 (cópia)"]);
  }
  assert.match(b.read().notice, /Do celular 2/);
  b.understood();
  assert.deepEqual([b.read().notice, a.read().notice], [undefined, undefined]);
  // Removing what changed elsewhere keeps it, and editing what was removed elsewhere keeps the text.
  const copy = a.read().items.find((x) => x.id !== key);
  b.keep(recipe({ name: "Nova" }), b.read().items.find((x) => x.id === key));
  await b.drain(far.send);
  a.remove(key);
  await a.drain(far.send);
  await a.pull(far.load);
  assert.deepEqual([names(a), /mantida/.test(a.read().notice)], [["Do celular 2 (cópia)", "Nova"], true]);
  b.remove(copy.id);
  await b.drain(far.send);
  a.keep(recipe({ name: "Mantida" }), copy);
  await a.drain(far.send);
  assert.ok([...far.rows.values()].some((x) => x.name === "Mantida"));
});
test("a version that arrives while the editor is open is not replaced, and refusals do not hold the others", async () => {
  const far = server(),
    a = open(),
    b = open();
  a.keep(recipe());
  await a.drain(far.send);
  await b.pull(far.load);
  const opened = a.read().items[0];
  b.keep(recipe({ name: "Mudou" }), b.read().items[0]);
  await b.drain(far.send);
  await a.pull(far.load);
  a.keep(recipe({ name: "Editei antes" }), opened);
  assert.deepEqual([names(a), !!a.read().notice], [["Editei antes (cópia)", "Mudou"], true]);

  const db = open(),
    bad = db.keep(recipe({ name: "Ruim" }));
  db.keep(recipe({ name: "Boa" }));
  const send = async (op, key) => {
    if (op.name === "Ruim") throw fail(400);
    return far.send(op, key);
  };
  await assert.rejects(db.drain(send), /não aceitou/);
  assert.deepEqual([db.read().queue.length, db.read().queue[0].refused], [1, "x"]);
  await assert.rejects(db.drain(async () => { throw fail(500); }));
  await db.pull(far.load);
  assert.ok(names(db).includes("Ruim"));
  db.keep(recipe({ name: "Corrigida" }), db.read().items.find((x) => x.id === bad));
  await db.drain(send);
  assert.equal(far.rows.get(bad).name, "Corrigida");
  // A change during the reading is not replaced.
  await db.pull(async () => { db.keep(recipe({ name: "Durante" })); return { items: [] }; });
  assert.ok(names(db).includes("Durante"));
  for (let i = names(db).length; i < 100; i++) db.keep(recipe({ name: "n" + i }));
  assert.throws(() => db.keep(recipe()), /100 receitas/);
});
