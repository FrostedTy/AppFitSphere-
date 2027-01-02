import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { fromPanel, ownsBack, parentOf, tabOf } from "../src/utils/navigation.ts";
import {
  amountOf, amountText, atHome, contentOf, draftOf, entries, finished, labelOf, labelState, lookFirst, matches, pantryStore,
} from "../src/utils/pantry.ts";

const disk = (data = {}) => ({
  read: (k) => (data[k] ? JSON.parse(data[k]) : null),
  write: (k, v) => void (data[k] = JSON.stringify(v)),
});
const open = (data) => pantryStore(disk(data), "me", randomUUID);
const plain = (name) => ({ name, amount: null, unit: null });
const names = (db) => atHome(db.read().items).map((x) => x.name);
const ok = async ({ id, action }) => ({ id, action });
const fail = (status, message = "x") => Object.assign(Error(message), { status });
// The same rule as the server: the latest decision prevails.
function server() {
  const rows = new Map(), seen = [];
  return {
    rows, seen,
    send: async (op, key) => {
      seen.push({ op, key });
      const old = rows.get(op.id);
      if (!old || old.at <= op.at) rows.set(op.id, op);
      return { id: op.id, action: op.action };
    },
    load: async () => ({
      items: [...rows.values()].filter((x) => x.action === "put").map(({ action, owner, salt, ...x }) => x),
    }),
  };
}

test("text becomes a list shown before saving", () => {
  const list = (raw) => entries(raw, [], "fridge").map((x) => [x.name, x.amount, x.unit]);
  assert.deepEqual(list("ovos, arroz e frango"), [["ovos", null, null], ["arroz", null, null], ["frango", null, null]]);
  assert.deepEqual(list("1,5 kg de arroz, 2 latas de atum\n500g de frango; 2 litros de leite"), [
    ["arroz", 1500, "g"], ["latas de atum", 2, "un"], ["frango", 500, "g"], ["leite", 2000, "ml"],
  ]);
  // Dictated.
  assert.deepEqual(list("dois ovos vírgula uma alface virgula queijo."), [["ovos", 2, "un"], ["alface", 1, "un"], ["queijo", null, null]]);
  assert.deepEqual(list("Café com leite e pão de queijo"), [["Café com leite", null, null], ["pão de queijo", null, null]]);
  // Words that only look like a separator, a number or a measure stay in the name.
  assert.deepEqual(list("creme de leite, 7up, 2, gelatina, um"), [
    ["creme de leite", null, null], ["7up", null, null], ["2", null, null], ["gelatina", null, null], ["um", null, null],
  ]);
  assert.deepEqual(list("0 ovos, 200000 kg de sal"), [["0 ovos", null, null], ["200000 kg de sal", null, null]]);
  assert.deepEqual(list(" , ;\n e . "), []);
});
test("repeated names are marked only in the same place", () => {
  const db = open();
  db.add([plain("Maçãs")], "fridge");
  const flags = (place) => entries("maçãs, uva, UVA", db.read().items, place).map((x) => x.repeated);
  assert.deepEqual([flags("fridge"), flags("freezer")], [[true, false, true], [false, false, true]]);
});
test("amounts keep grams, milliliters and units, and are never invented", () => {
  assert.deepEqual(amountOf("1,5", "kg"), { amount: 1500, unit: "g" });
  assert.deepEqual(amountOf(" ", "kg"), { amount: null, unit: null });
  for (const bad of ["0", "-1", "abc", "1,2345", "101"]) assert.throws(() => amountOf(bad, "kg"), /quantidade/);
  const text = (amount, unit) => amountText({ amount, unit });
  assert.deepEqual(
    [text(1500, "g"), text(200, "ml"), text(1, "un"), text(0.5, "un"), text(null, null), text(1000.5, "g")],
    ["1,5 kg", "200 ml", "1 unidade", "0,5 unidades", "", "1000,5 g"],
  );
});
test("label dates accept a day or only the month, and nothing else", () => {
  assert.deepEqual([labelOf("5/1/2027"), labelOf("03/2027"), labelOf(" "), labelOf("29-02-2028")], ["2027-01-05", "2027-03", null, "2028-02-29"]);
  for (const bad of ["31/02/2027", "13/2027", "05/01", "05/01/27", "01/27", "0/2027", "2027", "amanhã", "1/2/3/2027", "00/01/2027"])
    assert.throws(() => labelOf(bad), /data do rótulo/, bad);
});
test("the app compares the typed date and never says whether the food is good", () => {
  const at = (date, today = "2027-01-02") => labelState(date, today);
  assert.deepEqual([at(null).text, at(null).soon], ["Sem data informada", false]);
  assert.deepEqual([at("2027-01-01").past, at("2027-01-01").soon], [true, true]);
  assert.match(at("2027-01-01").text, /01\/01\/2027, já passou. Confira o rótulo/);
  assert.match(at("2027-01-02").text, /hoje$/);
  assert.match(at("2027-01-03").text, /amanhã$/);
  assert.match(at("2027-01-05").text, /em 3 dias$/);
  assert.equal(at("2027-01-06").soon, false);
  // A month counts until its last day.
  assert.deepEqual([at("2027-01", "2027-01-31").past, at("2027-01", "2027-02-01").past, at("2028-02", "2028-02-26").soon], [false, true, true]);
  for (const date of [null, "2026-01-01", "2027-01-02", "2027-01", "2030-01-01"])
    assert.ok(!/segur|estragad|vencid|pode comer|consum|jogue/i.test(at(date).text));
});
test("look first brings only near or past dates, oldest first", () => {
  const db = open();
  db.add(["a", "b", "c", "d"].map(plain), "fridge");
  const dates = { a: "04/01/2027", b: "", c: "01/01/2027", d: "01/2027" };
  for (const x of db.read().items) db.edit(x.id, contentOf({ ...draftOf(x), label: dates[x.name] }));
  assert.deepEqual(lookFirst(db.read().items, "2027-01-02").map((x) => x.name), ["c", "a"]);
});
test("editing keeps what was typed, validates and refuses items that are gone", () => {
  const db = open();
  db.add([{ name: "Leite", amount: 2000, unit: "ml" }], "fridge");
  const [x] = db.read().items,
    draft = draftOf(x);
  assert.deepEqual([draft.amount, draft.unit, draft.label], ["2", "L", ""]);
  const before = db.read().version;
  db.edit(x.id, contentOf(draft));
  assert.equal(db.read().version, before);
  db.edit(x.id, contentOf({ ...draft, name: " Leite  integral ", label: "03/2027", openedOn: "2027-01-02", note: " porta ", foodId: 458 }));
  const saved = db.read().items[0];
  assert.deepEqual([saved.name, saved.labelDate, saved.openedOn, saved.note, saved.foodId], ["Leite integral", "2027-03", "2027-01-02", "porta", 458]);
  assert.deepEqual(contentOf(draftOf(saved)), contentOf(draftOf(saved)));
  for (const bad of [{ name: " " }, { name: "x".repeat(61) }, { note: "x".repeat(201) }]) assert.throws(() => contentOf({ ...draft, ...bad }));
  assert.throws(() => db.edit("other", contentOf(draft)), /não está mais/);
  assert.equal(matches(saved, "PORTA"), true);
});
test("what ran out can be undone in full or bought again with only the name", () => {
  const db = open();
  db.add([{ name: "Arroz", amount: 1000, unit: "g" }], "cupboard");
  const x = db.read().items[0];
  db.finish(x.id);
  assert.deepEqual([names(db), finished(db.read().items).map((y) => y.name), db.read().items[0].amount], [[], ["Arroz"], null]);
  db.restore(x);
  assert.deepEqual([names(db), finished(db.read().items), db.read().items[0].amount], [["Arroz"], [], 1000]);
  db.finish(x.id);
  db.again(x.id);
  assert.deepEqual([names(db), db.read().items[0].amount, db.read().items[0].place], [["Arroz"], null, "cupboard"]);
  db.remove(x.id);
  db.remove(x.id);
  assert.deepEqual([db.read().items, db.read().queue.length], [[], 1]);
  db.restore(x);
  assert.deepEqual([names(db), db.read().queue.map((j) => j.action)], [["Arroz"], ["put"]]);
  // A name that is at home again is not offered.
  db.add([plain("ovo")], "fridge");
  const egg = db.read().items.find((y) => y.name === "ovo");
  db.finish(egg.id);
  db.add([plain("Ovo")], "fridge");
  assert.deepEqual(finished(db.read().items), []);
});
test("limits hold on every way in", () => {
  const db = open();
  for (let i = 0; i < 4; i++) db.add(Array.from({ length: 50 }, (_, n) => plain("item " + i + n)), "fridge");
  const [first] = db.read().items;
  assert.throws(() => db.add([plain("mais")], "fridge"), /Limite de 200/);
  db.finish(first.id);
  db.add([plain("mais")], "fridge");
  assert.throws(() => db.again(first.id), /Limite de 200/);
  assert.throws(() => db.restore(first), /Limite de 200/);
  assert.equal(names(db).length, 200);
  assert.throws(() => open().add([], "fridge"));
  assert.throws(() => open().add(Array(51).fill(plain("x")), "fridge"), /50/);
  const other = open();
  assert.throws(() => other.add([plain("ok"), plain("x".repeat(61))], "fridge"));
  assert.equal(other.read().items.length, 0);
});
test("offline changes survive a restart, go once and keep only the latest state", async () => {
  const data = {},
    far = server();
  const db = open(data);
  db.add([plain("Ovo"), plain("Pão")], "fridge");
  const [egg, bread] = db.read().items;
  db.edit(egg.id, { ...contentOf(draftOf(egg)), name: "Ovos" });
  db.remove(bread.id);
  const again = open(data);
  await assert.rejects(again.drain(async () => { throw fail(undefined, "sem rede"); }));
  assert.equal(again.read().queue.length, 2);
  await again.drain(far.send);
  assert.deepEqual([again.read().queue, far.seen.length], [[], 2]);
  const { op } = far.seen.find((x) => x.op.id === egg.id);
  assert.deepEqual(Object.keys(op).sort(), ["action", "amount", "at", "foodId", "id", "labelDate", "name", "note", "openedOn", "owner", "place", "salt", "state", "unit"]);
  assert.deepEqual(Object.keys(far.seen.find((x) => x.op.id === bread.id).op).sort(), ["action", "at", "id", "owner", "salt"]);
  await again.pull(far.load);
  assert.deepEqual([names(again), again.read().ready], [["Ovos"], true]);
});
test("a lost answer repeats the same request, and a change meanwhile goes as a new one", async () => {
  const db = open(),
    far = server();
  db.add([plain("Ovo")], "fridge");
  await assert.rejects(db.drain(async (op, key) => { await far.send(op, key); throw fail(undefined); }));
  await db.drain(far.send);
  assert.equal(far.seen[0].key, far.seen[1].key);
  assert.deepEqual(far.seen[0].op, far.seen[1].op);
  const x = db.read().items[0];
  db.edit(x.id, { ...contentOf(draftOf(x)), name: "B" });
  await db.drain(async (op, key) => {
    if (op.name === "B") db.edit(x.id, { ...contentOf(draftOf(x)), name: "C" });
    return far.send(op, key);
  });
  assert.deepEqual([db.read().queue, far.rows.get(x.id).name], [[], "C"]);
  assert.notEqual(far.seen.at(-1).key, far.seen.at(-2).key);
});
test("a refused item does not hold the others and can be corrected", async () => {
  const db = open(),
    far = server();
  db.add([plain("ruim"), plain("bom")], "fridge");
  const send = async (op, key) => { if (op.name === "ruim") throw fail(400, "Recusado"); return far.send(op, key); };
  await assert.rejects(db.drain(send), /não aceitou/);
  assert.deepEqual([far.rows.size, db.read().queue.map((j) => j.refused)], [1, ["Recusado"]]);
  // Reading the account does not erase it.
  await db.pull(far.load);
  assert.deepEqual(names(db), ["bom", "ruim"]);
  const x = db.read().items.find((y) => y.name === "ruim");
  db.edit(x.id, { ...contentOf(draftOf(x)), name: "melhor" });
  await db.drain(send);
  assert.deepEqual([db.read().queue, far.rows.size], [[], 2]);
});
test("two devices: the latest change prevails, a removed item stays removed and a slow clock still works", async () => {
  const far = server(),
    one = open(),
    two = open();
  one.add([plain("Queijo")], "fridge");
  await one.drain(far.send);
  await two.pull(far.load);
  const x = two.read().items[0];
  one.edit(x.id, { ...contentOf(draftOf(x)), name: "Queijo antigo" });
  await new Promise((r) => setTimeout(r, 3));
  two.remove(x.id);
  await two.drain(far.send);
  await one.drain(far.send);
  await one.pull(far.load);
  assert.deepEqual([names(one), names(two)], [[], []]);

  one.add([plain("Uva")], "fridge");
  const grape = one.read().items[0];
  far.rows.set(grape.id, { ...grape, action: "put", at: new Date(Date.now() + 3600000).toISOString() });
  const book = open();
  await book.pull(far.load);
  book.finish(grape.id);
  await book.drain(far.send);
  assert.equal(far.rows.get(grape.id).state, "finished");
});
test("a change during the reading is not replaced, and accounts stay apart", async () => {
  const data = {},
    db = open(data);
  await db.pull(async () => { db.add([plain("Novo")], "fridge"); return { items: [] }; });
  assert.deepEqual([names(db), db.read().ready], [["Novo"], undefined]);
  await db.drain(ok);
  await assert.rejects(db.pull(async () => { throw fail(404); }));
  assert.deepEqual([names(db), db.read().ready], [["Novo"], undefined]);
  assert.deepEqual(open().read().items, []);
});
test("the list opens from the diary and goes back to it", () => {
  assert.deepEqual([tabOf("pantry"), parentOf("pantry", false), parentOf("pantry", true), ownsBack("pantry")], ["nutrition", "nutrition", "nutrition", true]);
  assert.deepEqual([fromPanel("nutrition", "pantry", true), fromPanel("pantry", "nutrition", true), fromPanel("nutrition", "pantry", false)], [true, true, false]);
});
