import { test } from "node:test";
import assert from "node:assert/strict";
import {
  queryFor,
  toggle,
  applyFavorite,
  validDraft,
  draftFor,
  createPageLoader,
  listState,
} from "../src/utils/catalog.ts";
test("search and combined filters use stable page keys", () => {
  const q = queryFor(" Tríceps & bíceps ", { equipment: "Barra W", scope: "", favorites: "true" }, 20);
  assert.deepEqual(Object.fromEntries(new URLSearchParams(q)), {
    limit: "20",
    offset: "20",
    search: "Tríceps & bíceps",
    equipment: "Barra W",
    favorites: "true",
  });
  assert.equal(q, queryFor("Tríceps & bíceps", { favorites: "true", equipment: "Barra W" }, 20));
  assert.equal(queryFor(" ", {}), "limit=20&offset=0");
});
test("selection keeps order across pages without duplicates", () => {
  const ids = toggle(["b"], "a");
  assert.deepEqual(toggle(ids, "b"), ["a"]);
  assert.deepEqual(ids, ["b", "a"]);
});
test("favorite updates only its row and preserves cached objects", () => {
  const rows = [
    { id: "a", favorite: false },
    { id: "b", favorite: true },
  ];
  const next = applyFavorite(rows, "a", true);
  assert.ok(next[0].favorite && !rows[0].favorite);
  assert.equal(next[1], rows[1]);
  assert.deepEqual(applyFavorite(next, "a", false), rows);
});
test("private creation and editing require a name, muscle and equipment", () => {
  const item = draftFor();
  assert.equal(validDraft(item), false);
  Object.assign(item, { name: "Teste", muscleGroup: "Costas", equipment: ["Polia"] });
  assert.ok(validDraft(item));
  const copy = draftFor(item);
  copy.equipment = toggle(copy.equipment, "Polia");
  assert.ok(!validDraft(copy) && validDraft(item));
  assert.equal(draftFor({ ...item, instructions: null }).instructions, "");
});
test("empty, error, pending and ready states", () => {
  assert.equal(listState(false, "", 0), "empty");
  assert.equal(listState(false, "offline", 0), "error");
  assert.equal(listState(true, "", 0), "loading");
  assert.equal(listState(false, "", 1), "ready");
});
test("stale results discarded, account data isolated and in-flight queries reused", async () => {
  let finish,
    calls = 0;
  const a = createPageLoader((q) => {
    calls++;
    return q === "slow" ? new Promise((r) => (finish = r)) : Promise.resolve("A");
  });
  const b = createPageLoader(async () => "B");
  const slow = a.read("slow");
  assert.equal(await a.read("page"), "A");
  finish("late");
  assert.equal(await slow, undefined);
  assert.equal(await b.read("page"), "B");
  assert.equal(await a.read("page"), "A");
  assert.equal(calls, 2);
  a.invalidate();
  assert.deepEqual(await Promise.all([a.read("page"), a.read("page")]), [undefined, "A"]);
  assert.equal(calls, 3);
  const pending = a.read("page");
  a.cancel();
  assert.equal(await pending, undefined);
});
test("network failures can be retried", async () => {
  let fail = true;
  const loader = createPageLoader(async () => {
    if (fail) throw Error("offline");
    return 42;
  });
  await assert.rejects(loader.read("page"), /offline/);
  fail = false;
  assert.equal(await loader.read("page"), 42);
});
