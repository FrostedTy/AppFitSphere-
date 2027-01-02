import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { foods } from "../src/utils/foods.ts";
import {
  blankMenu, buyRows, changedSince, daysOf, detailOf, dishOfPlan, menuDraft, menuStore, onDay, outside, pickFavorite, planOf, repeatable, snapshot, sumText,
  titleOf, weekday, weekOf,
} from "../src/utils/menu.ts";
import { totals } from "../src/utils/meals.ts";
import { dishFor } from "../src/utils/recipes.ts";

const disk = (data = {}) => ({
  read: (k) => (data[k] ? JSON.parse(data[k]) : null),
  write: (k, v) => void (data[k] = JSON.stringify(v)),
});
const open = (data) => menuStore(disk(data), "me", randomUUID);
const fail = (status) => Object.assign(Error("x"), { status });
const part = (name, amount, unit = "g", extra) => ({ name, amount, unit: amount === null ? null : unit, grams: null, foodId: null, count: "yes", ...extra });
const recipe = (id, servings, ...ingredients) => ({ id, rev: id, name: "Receita " + id, servings, minutes: null, method: null, readyGrams: null, ingredients });
// Monday is 2027-01-04.
const today = "2027-01-05",
  sunday = "2027-01-10";
const plan = (extra) => ({ id: randomUUID(), at: "2027-01-01T00:00:00.000Z", state: "planned", day: today, meal: "lunch", name: "x", recipeId: null, portions: null, cook: null, dish: null, ...extra });
const cook = (recipeId, n, day = today, extra) => plan({ recipeId, portions: 1, cook: n, day, ...extra });
const stock = (name, amount, unit = "g", extra) => ({
  id: randomUUID(), at: "2027-01-01T00:00:00.000Z", state: "have", place: "cupboard", name, amount, unit: amount === null ? null : unit, labelDate: null, openedOn: null, note: null, foodId: null, ...extra,
});
const brief = (rows) => rows.map((x) => [x.name, x.amount, x.unit, x.home, x.listed, x.buy, x.missing]);
function server() {
  const rows = new Map();
  return {
    rows,
    send: async (op) => {
      const old = rows.get(op.id);
      if (!old || old.at <= op.at) rows.set(op.id, op);
      return { id: op.id, action: op.action };
    },
    load: async () => ({
      items: structuredClone([...rows.values()].filter((x) => x.action === "put").map(({ action, owner, salt, ...x }) => x)),
    }),
  };
}

test("weeks start on Monday, also across the year", () => {
  assert.deepEqual(["2027-01-04", "2027-01-10", "2027-01-03", "2026-12-31"].map(weekOf), ["2027-01-04", "2027-01-04", "2026-12-28", "2026-12-28"]);
  assert.deepEqual([daysOf("2026-12-28")[6], weekday(sunday), weekday("2027-01-04")], ["2027-01-03", "Domingo", "Segunda"]);
  const list = [plan({ meal: "dinner" }), plan({ meal: "snack" }), plan({ meal: "breakfast" }), plan({ meal: "lunch" }), plan({ day: sunday })];
  assert.deepEqual(onDay(list, today).map((x) => x.meal), ["breakfast", "lunch", "snack", "dinner"]);
});
test("the sum of the week matches a sum made by hand", () => {
  const a = recipe("a", 4, part("arroz", 500), part("ovos", 3, "un"), part("azeite", 1, "tbsp"), part("sal", null, null, { count: "no" }), part("leite", 250, "ml")),
    b = recipe("b", 2, part("Arroz", 250), part("ovo", 1, "un"), part("arroz integral", 100), part("frango", 1000));
  // a: 2 of 4 twice = the whole recipe. b: 3 of 2 = one and a half.
  const items = [cook("a", 2), cook("a", 2, sunday), cook("b", 3, "2027-01-07")];
  const rows = buyRows(items, [a, b], [], today, sunday);
  assert.deepEqual(brief(rows), [
    ["arroz", 875, "g", 0, 0, 875, true],
    ["arroz integral", 150, "g", 0, 0, 150, true],
    ["azeite", null, null, 0, 0, null, true],
    ["frango", 1500, "g", 0, 0, 1500, true],
    ["leite", 250, "ml", 0, 0, 250, true],
    // 3 + 1.5 eggs: rounded only once, at the end.
    ["ovos", 5, "un", 0, 0, 5, true],
    ["sal", null, null, 0, 0, null, false],
  ]);
  // Only until the day chosen, always from today on.
  assert.deepEqual(brief(buyRows(items, [a, b], [], today, today)).map((x) => x.slice(0, 2)), [["arroz", 250], ["azeite", null], ["leite", 125], ["ovos", 2], ["sal", null]]);
  // Leftovers, meals already eaten, past days and recipes removed ask for nothing.
  const none = [cook("a", 0), cook("a", 2, today, { state: "eaten" }), cook("a", 2, "2027-01-04"), cook("gone", 2, today, { name: "Sumiu" }), plan({ name: "Almoço fora" })];
  assert.deepEqual(buyRows(none, [a, b], [], today, sunday), []);
  const favorite = plan({ name: "Prato", dish: { portion: null, calories: 1, proteinGrams: null, carbohydratesGrams: null, fatGrams: null } });
  assert.deepEqual(outside([...none, favorite, favorite], [a, b], today, sunday), ["Sumiu", "Prato"]);
  // A third three times is whole again.
  const third = recipe("c", 3, part("farinha", 100), part("limão", 1, "un"));
  assert.deepEqual(brief(buyRows([1, 1, 1].map((n) => cook("c", n)), [third], [], today, sunday)).map((x) => x[1]), [100, 1]);
  assert.throws(() => buyRows([cook("c", 50)], [recipe("c", 1, part("x", 90000))], [], today, sunday), /alta demais/);
});
test("only the same name, unit and a known amount are discounted", () => {
  const a = recipe("a", 1, part("arroz", 1000), part("ovos", 6, "un"), part("leite", 500, "ml"), part("feijão", 300), part("azeite", 2, "tbsp"), part("aveia", 100));
  const items = [cook("a", 1)];
  const rows = (...pantry) => Object.fromEntries(buyRows(items, [a], pantry, today, sunday).map((x) => [x.name, x]));
  let x = rows(stock("Arroz", 400), stock("arroz", 100), stock("ovo", 2, "un"), stock("leite", 1, "un"), stock("feijão", null), stock("Azeite", 1, "un"), stock("aveia", 500, "g", { labelDate: "2027-01-01" }));
  assert.deepEqual(brief(Object.values(x)), [
    ["arroz", 1000, "g", 500, 0, 500, true],
    // A past date does not count as available.
    ["aveia", 100, "g", 0, 0, 100, true],
    ["azeite", null, null, 0, 0, null, false],
    ["feijão", 300, "g", 0, 0, 300, false],
    ["leite", 500, "ml", 0, 0, 500, false],
    ["ovos", 6, "un", 2, 0, 4, true],
  ]);
  assert.equal(sumText(x.arroz), "Preciso de 1 kg · tenho 500 g · comprar 500 g");
  assert.match(x["feijão"].notes.join(" "), /tem em casa: feijão.*Confira se basta/);
  assert.match(x.aveia.notes.join(" "), /data já passada/);
  // What is already on the list, in the cart too, is not bought twice.
  x = rows(stock("arroz", 300, "g", { state: "buy", place: null }), stock("Arroz", 700, "g", { state: "cart", place: null }), stock("ovos", null, null, { state: "buy", place: null }), stock("azeite", null, null, { state: "cart", place: null }));
  assert.deepEqual([x.arroz.buy, x.arroz.listed, x.arroz.missing, x.ovos.buy, x.ovos.missing, x.azeite.missing], [0, 1000, false, 6, false, false]);
  assert.match(sumText(x.arroz), /não falta/);
  // Spoons and grams of the same food: one line, and the person is told.
  const both = buyRows([cook("b", 1)], [recipe("b", 1, part("açúcar", 2, "tbsp"), part("açúcar", 100))], [], today, sunday);
  assert.deepEqual([both.length, both[0].amount, both[0].more], [1, 100, true]);
  // Another food with a longer name is not the same one.
  assert.equal(rows(stock("arroz integral", 5000)).arroz.buy, 1000);
});
test("after the shopping, only real changes are noticed", () => {
  const a = recipe("a", 1, part("arroz", 500), part("azeite", 1, "tbsp"), part("sal", null, null, { count: "no" })),
    b = recipe("b", 1, part("feijão", 200), part("arroz", 100));
  const one = cook("a", 1),
    two = cook("b", 1, sunday),
    list = (...x) => x.map(([name, amount]) => stock(name, amount, "g", { state: "buy", place: null }));
  const bought = list(["arroz", 600], ["azeite", null], ["feijão", 200]),
    last = snapshot([one, two], [a, b], bought, today, sunday);
  const diff = (items = [one, two], pantry = bought, recipes = [a, b], day = today) => changedSince(last, items, recipes, pantry, day);
  assert.equal(diff(), null);
  assert.equal(changedSince(null, [one], [a], [], today), null);
  // Bringing it home, cooking, and days going by are the normal course.
  assert.equal(diff(undefined, bought.map((x) => ({ ...x, state: "have", place: "cupboard" }))), null);
  assert.equal(diff([{ ...one, state: "eaten" }, two]), null);
  assert.equal(diff(undefined, undefined, undefined, sunday), null);
  assert.equal(diff([], [], undefined, "2027-01-11"), null);
  // Something ran out, another meal, another recipe.
  assert.deepEqual(diff(undefined, bought.slice(1)), { more: ["arroz"], less: [] });
  assert.deepEqual(diff([one, two, cook("b", 2)]), { more: ["arroz", "feijão"], less: [] });
  assert.deepEqual(diff([one]), { more: [], less: ["arroz", "feijão"] });
  assert.deepEqual(diff(undefined, undefined, [a, { ...b, ingredients: [part("lentilha", 200), part("arroz", 100)] }]), { more: ["lentilha"], less: ["feijão"] });
  // What the person chose not to buy does not come back as a warning.
  const without = snapshot([one, two], [a, b], [], today, sunday);
  assert.equal(changedSince(without, [one, two], [a, b], [], today), null);
});
test("choosing what to plan has the limits of the server", () => {
  const a = recipe("a", 4, part("arroz", 500, "g", { foodId: foods[0].id })),
    draft = { ...blankMenu(today, "recipe"), meal: "lunch", recipeId: "a" };
  assert.deepEqual(planOf({ ...draft, portions: "1,5", cook: "0" }, [a]), { day: today, meal: "lunch", name: "Receita a", recipeId: "a", portions: 1.5, cook: 0, dish: null });
  for (const [bad, message] of [
    [{ meal: null }, /refeição do dia/], [{ recipeId: null }, /receita/], [{ recipeId: "z" }, /receita/], [{ portions: "0" }, /vai comer/], [{ portions: "51" }, /vai comer/],
    [{ cook: "" }, /preparar/], [{ cook: "51" }, /preparar/], [{ cook: "-1" }, /preparar/], [{ from: "text" }, /Escreva/], [{ from: "text", text: "x".repeat(201) }, /200/], [{ from: "favorite" }, /favorita/],
  ])
    assert.throws(() => planOf({ ...draft, ...bad }, [a]), message);
  const favorite = { id: "f", name: "Prato", kind: "dinner", portion: "1 prato", calories: 500, proteinGrams: null, carbohydratesGrams: 50, fatGrams: 10 },
    kept = planOf({ ...draft, from: "favorite", favorite: pickFavorite(favorite) }, [a]),
    text = planOf({ ...draft, from: "text", text: " almoço  fora " }, [a]),
    own = planOf(draft, [a]);
  for (const x of [kept, text, own]) assert.deepEqual(planOf(menuDraft(x), [a]), x);
  assert.deepEqual(dishOfPlan(kept, []), { name: "Prato", kind: "lunch", portion: "1 prato", calories: 500, proteinGrams: null, carbohydratesGrams: 50, fatGrams: 10 });
  assert.deepEqual([dishOfPlan(text, []).name, dishOfPlan(text, []).calories], ["almoço fora", null]);
  assert.deepEqual(dishOfPlan(own, [a]), { ...dishFor(a, { portions: 1 }), kind: "lunch" });
  // The recipe was corrected, and then removed. The plan keeps its name, without inventing values.
  assert.equal(titleOf(own, [{ ...a, name: "Novo" }]), "Novo");
  assert.deepEqual([titleOf(own, []), dishOfPlan(own, []).calories, dishOfPlan(own, []).portion, detailOf(own, [])], ["Receita a", null, "1 porção", "1 porção · a receita foi excluída"]);
  assert.deepEqual(planOf(menuDraft(own), [], own), own);
  assert.match(detailOf({ ...own, cook: 0 }, [a]), /sobra/);
  const sums = totals([kept, text].map((x) => dishOfPlan(x, [])));
  assert.deepEqual([sums.calories, sums.proteinGrams], [{ sum: 500, missing: 1 }, { sum: null, missing: 2 }]);
});
test("repeating a week brings what is missing, from today on, as planned", () => {
  const before = [
    plan({ day: "2026-12-28", name: "segunda" }), plan({ day: "2026-12-29", name: "terça", state: "eaten" }),
    cook("a", 2, "2027-01-03", { name: "domingo" }), plan({ day: "2026-12-29", name: "já tem" }), plan({ day: "2026-12-27", name: "antes" }),
  ];
  const list = repeatable([...before, plan({ name: "já tem" })], "2027-01-04", today);
  assert.deepEqual(list.map((x) => [x.day, x.name, x.cook, x.state]), [[today, "terça", null, undefined], [sunday, "domingo", 2, undefined]]);
  const db = open();
  db.add(list);
  assert.ok(db.read().items.every((x) => x.state === "planned"));
  assert.deepEqual(repeatable([...before, ...db.read().items, plan({ name: "já tem" })], "2027-01-04", today), []);
});
test("offline, lost answers, two devices and limits", async () => {
  const data = {},
    far = server(),
    db = open(data),
    other = open();
  const text = (name, day = today) => ({ day, meal: "lunch", name, recipeId: null, portions: null, cook: null, dish: null });
  db.add([text("um"), { ...text("dois"), dish: { portion: null, calories: 1, proteinGrams: 2, carbohydratesGrams: 3, fatGrams: 4 } }]);
  await assert.rejects(db.drain(async (op) => { await far.send(op); throw fail(undefined); }));
  const again = open(data);
  await again.drain(far.send);
  await again.pull(far.load);
  await other.pull(far.load);
  const names = (x) => x.read().items.map((y) => y.name).sort();
  assert.deepEqual([names(again), names(other), far.rows.size, again.read().ready], [["dois", "um"], ["dois", "um"], 2, true]);
  const [one, two] = again.read().items;
  // The same content asks for nothing, even with the fields in another order.
  again.edit(two.id, { ...two, dish: Object.fromEntries(Object.entries(two.dish).reverse()) });
  again.mark(one.id, "planned");
  assert.equal(again.read().queue.length, 0);
  // Removed here, and an older change from the other device arrives late.
  other.mark(one.id, "eaten");
  const until = Date.now() + 3;
  while (Date.now() < until) await new Promise((r) => setTimeout(r, 1));
  again.remove(one.id);
  await again.drain(far.send);
  await other.drain(far.send);
  for (const x of [again, other]) {
    await x.pull(far.load);
    assert.deepEqual(names(x), ["dois"]);
  }
  again.restore([one]);
  await again.drain(far.send);
  await other.pull(far.load);
  assert.deepEqual(names(other), ["dois", "um"]);
  assert.throws(() => other.edit("nada", text("x")), /não está mais/);
  // One refused meal does not hold the others.
  again.add([text("ruim"), text("boa", sunday)]);
  await assert.rejects(again.drain(async (op) => { if (op.name === "ruim") throw fail(400); return far.send(op); }), /não aceitou/);
  assert.deepEqual([again.read().queue.length, again.read().queue[0].refused], [1, "x"]);

  const full = open();
  full.add(Array.from({ length: 15 }, (_, i) => text("n" + i)));
  const size = full.read().items.length;
  assert.throws(() => full.add([text("mais")]), /15 itens por dia, em 05\/01/);
  full.add([text("outro dia", sunday)]);
  assert.throws(() => full.edit(full.read().items.find((x) => x.day === sunday).id, text("x")), /15/);
  assert.equal(full.read().items.length, size + 1);
  assert.throws(() => full.add([]), /pelo menos uma/);
});
