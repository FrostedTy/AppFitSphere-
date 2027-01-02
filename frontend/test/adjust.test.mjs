import test from "node:test";
import assert from "node:assert/strict";
import { editedGoal, isAnswer } from "../src/utils/adjust.ts";

test("adjustment: the edited goal stays within one small step up", () => {
  assert.equal(editedGoal(" 2050 ", 2000), 2050);
  assert.equal(editedGoal("2150", 2000), 2150);
  for (const text of ["", "2000", "1900", "2151", "2050.5", "2e3", "abc"])
    assert.throws(() => editedGoal(text, 2000), /entre 2001 e 2150/);
});
test("adjustment: an unknown answer is refused", () => {
  const ok = { status: "ready", consented: true, history: [], undo: null, review: null };
  assert.ok(isAnswer(ok));
  assert.ok(isAnswer({ ...ok, review: { lines: ["x"] } }));
  for (const bad of [{ ...ok, status: "other" }, { ...ok, history: null }, { ...ok, review: {} }, null])
    assert.ok(!isAnswer(bad));
});
