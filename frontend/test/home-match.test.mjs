import { test } from "node:test";
import assert from "node:assert/strict";
import { homeMatcher, homeNotes, linkable, partsOf } from "../src/utils/home-match.ts";
import { mealIdeas } from "../src/utils/meal-idea.ts";
import { foods } from "../src/utils/foods.ts";

const today = "2027-01-02";
const item = (name, extra = {}) => ({
  id: name, state: "have", at: "2027-01-01T00:00:00.000Z", name, place: "fridge",
  amount: null, unit: null, labelDate: null, openedOn: null, note: null, foodId: null, ...extra,
});
const has = (home, food, extra) => homeMatcher([item(home, extra)], today)(food).found.length === 1;
const show = ({ found, missing, past }) => [found.map((x) => x.name), missing, past.map((x) => x.name)];

test("the foods of a meal come from its name, without cutting names of the table", () => {
  assert.deepEqual(partsOf("Arroz, tipo 1, cozido (150 g) + Feijão, carioca, cozido (100 g)"), ["Arroz, tipo 1, cozido", "Feijão, carioca, cozido"]);
  assert.deepEqual(partsOf("Ovo, de galinha, inteiro, cozido/10minutos"), ["Ovo, de galinha, inteiro, cozido/10minutos"]);
  assert.deepEqual(partsOf("Arroz, feijão e 1,5 concha de lentilha com ovo; arroz"), ["Arroz", "feijão", "1,5 concha de lentilha", "ovo"]);
  assert.deepEqual(partsOf("Salada c/ tomate, sem cebola"), ["Salada", "tomate"]);
  assert.deepEqual(partsOf("Frango sem pele"), ["Frango"]);
  assert.deepEqual(partsOf("!!"), []);
});
test("the same food written in other ways is found", () => {
  for (const [home, food] of [
    ["mandioca", "Aipim frito"], ["batata", "Batata, inglesa, frita"], ["Macaxeira", "mandioca"], ["ovos", "2 ovos mexidos"], ["Ovo", "Ovo, de galinha, inteiro, cozido/10minutos"],
    ["arroz", "Arroz, tipo 1, cozido"], ["arroz branco", "arroz"], ["feijão", "Feijão, carioca, cozido"], ["Feijão preto", "1 concha de feijão"],
    ["frango", "Frango, peito, sem pele, grelhado"], ["peito de frango", "frango grelhado"], ["atum", "1 lata de atum"], ["latas de atum", "atum"],
    ["patinho", "Carne, bovina, patinho, sem gordura, grelhado"], ["carne moída", "Carne, bovina, acém, moído, cozido"], ["mussarela", "queijo mozarela"],
    ["queijo", "muçarela"], ["leite desnatado", "200 ml de leite"], ["aveia em flocos", "2 colheres de sopa de aveia"], ["pão francês", "pão"],
    ["cenouras", "Cenoura, crua"], ["batata doce", "Batata, doce, cozida"], ["manteiga", "Manteiga, com sal"], ["café", "Café, infusão 10%"],
  ]) assert.ok(has(home, food), home + " / " + food);
  // The link to the table that the person confirmed also counts.
  const rice = foods.find((x) => x.name === "Arroz, integral, cozido");
  assert.ok(!has("arroz da vó", "arroz integral"));
  assert.ok(has("arroz da vó", "arroz integral", { foodId: rice.id }));
});
test("in doubt it is not found, even when a word is shared", () => {
  for (const [home, food] of [
    ["leite", "Doce de leite"], ["leite", "Leite, condensado"], ["leite condensado", "leite"], ["leite", "Leite, de coco"], ["batata", "Batata, doce, cozida"],
    ["batata doce", "batata"], ["feijão preto", "Feijão, carioca, cozido"], ["laranja", "Suco de laranja"], ["banana", "Bolo de banana"],
    ["queijo", "Pão de queijo"], ["pão", "Pão de queijo"], ["pão", "Torrada, pão francês"], ["carne", "Pastel, de carne, frito"], ["frango", "Frango, coração, grelhado"],
    ["frango", "Caldo de frango"], ["arroz", "Arroz carreteiro"], ["arroz", "Arroz, integral, cozido"], ["leite", "leite sem lactose"], ["açúcar", "Café sem açúcar"],
    ["lima", "limão"], ["coco", "coca"], ["mel", "melancia"], ["morango", "moranga"], ["ovo", "Ovo, de codorna, inteiro, cru"], ["patinho moído", "Carne, bovina, patinho, sem gordura, grelhado"], ["couve", "couve-flor"],
    ["manteiga", "Couve, manteiga, crua"], ["sal", "Manteiga, com sal"], ["galinha", "Ovo, de galinha, inteiro, frito"], ["constructor", "toString"],
  ]) assert.ok(!has(home, food), home + " / " + food);
});
test("buying something that is at home is reminded, with the amount and the past date", () => {
  const note = homeNotes([item("arroz branco", { amount: 2000, unit: "g" }), item("leite", { labelDate: "2026-12-01" }), item("café", { state: "buy", place: null })], today);
  assert.equal(note("arroz"), "Você anotou que tem em casa: arroz branco, 2 kg.");
  assert.equal(note("leite"), "Você anotou que tem em casa: leite, com a data já passada.");
  assert.deepEqual([note("café"), note("arroz integral"), note("doce de leite")], ["", "", ""]);
});
test("the same food is offered first to be linked", () => {
  const names = (x) => linkable(x).rows.map((y) => y.name);
  assert.deepEqual(names("leite").slice(0, 2).sort(), ["Leite, de vaca, desnatado, UHT", "Leite, de vaca, integral"]);
  assert.equal(names("arroz").length, 3);
  assert.equal(linkable("item qualquer zzz").exact, false);
});
test("past dates do not count, a good one does, and what ran out is ignored", () => {
  const match = homeMatcher([
    item("ovos", { labelDate: "2027-01-01" }), item("leite", { labelDate: "2026-12" }), item("leite integral", { labelDate: "2027-01" }),
    item("arroz", { labelDate: today }), item("feijão", { state: "finished" }),
  ], today);
  assert.deepEqual(show(match("Arroz, feijão, ovo, leite e pão")), [["arroz", "leite integral"], ["feijão", "pão"], ["ovos"]]);
});

const none = { calories: null, proteinGrams: null, carbohydratesGrams: null, fatGrams: null, water: null };
const meal = (name, calories) => ({
  id: name, name, kind: null, portion: null, calories, proteinGrams: 1, carbohydratesGrams: 1, fatGrams: 1,
  source: "MANUAL", edited: false, consumedAt: "2026-05-10T12:00:00.000Z",
});
const run = (rows, home, extra = {}) =>
  mealIdeas({ rows, favorites: [], goals: { ...none, calories: 500 }, ...extra }, [], 3, home && homeMatcher(home, today));
test("the list only chooses among meals that already fit and are not avoided", () => {
  const rows = [meal("Peixe", 100), meal("Arroz e peixe", 100), meal("Arroz, feijão", 501), meal("Arroz e camarão", 100), meal("Arroz e ovo", 100), meal("Ovo", 100)];
  const home = [item("arroz"), item("feijão"), item("ovos"), item("camarão")];
  const x = run(rows, home, { avoid: ["camarão"] });
  assert.deepEqual([x.status, x.avoided, x.ideas.map((i) => i.dish.name)], ["ok", 1, ["Arroz e ovo", "Ovo", "Arroz e peixe"]]);
  assert.deepEqual(show(x.ideas[2].home), [["arroz"], ["peixe"], []]);
  // Off: the same ideas as before, with nothing about the list.
  const off = run(rows, undefined, { avoid: ["camarão"] });
  assert.deepEqual([off.ideas.map((i) => i.dish.name), off.ideas[0].home], [["Peixe", "Arroz e peixe", "Arroz e ovo"], undefined]);
});
test("nothing found is explained, including what was left out by its date", () => {
  assert.equal(run([meal("Ovo", 100)], []).status, "home");
  const past = run([meal("Ovo", 100), meal("Ovos e pão", 100)], [item("ovos", { labelDate: "2026-12-01" })]);
  assert.deepEqual([past.status, past.past.map((x) => x.name)], ["home", ["ovos"]]);
  // The explanations about the goals come first.
  assert.equal(run([meal("Ovo", 900)], [item("ovo")]).status, "none");
  assert.equal(run([meal("Ovo", 100)], [item("ovo")], { goals: none }).status, "goals");
});
