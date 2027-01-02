import test from "node:test";
import assert from "node:assert/strict";
import { intents, limits, review, shift, step } from "../src/nutrition/adjust.js";

const today = "2027-02-15"; // the two weeks go from 01/02 to 14/02
const day = (n) => "2027-02-" + String(n).padStart(2, "0");
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const eaten = (calories, list = range(1, 10)) => list.map((n) => ({ day: day(n), calories }));
// The second week is "percent" away from the first.
const weighed = (percent, kg = 80) => [
  ...[1, 3, 5].map((n) => ({ day: day(n), kg })),
  ...[8, 10, 12].map((n) => ({ day: day(n), kg: kg * (1 + percent / 100) })),
];
const run = (extra = {}) =>
  review({ intent: "maintain", today, todayDone: false, goal: 2000, goalDay: null, days: eaten(2000), weights: weighed(0), ...extra });
const kind = (intent, percent, extra) => run({ intent, weights: weighed(percent), ...extra }).kind;

test("adjustment: each range, including its limits", () => {
  const cases = {
    maintain: [[-0.26, "up"], [-0.25, "keep"], [0, "keep"], [0.25, "keep"], [0.26, "above"]],
    gain: [[-1, "up"], [0.09, "up"], [0.1, "keep"], [0.25, "keep"], [0.3, "above"]],
    lose: [[-0.51, "up"], [-0.5, "keep"], [-0.25, "keep"], [-0.24, "above"], [0.5, "above"]],
  };
  for (const [intent, list] of Object.entries(cases))
    for (const [percent, expected] of list) assert.equal(kind(intent, percent), expected, intent + " " + percent);
});
test("adjustment: it never suggests a lower goal", () => {
  for (const intent of Object.keys(intents))
    for (let p = -300; p <= 300; p++)
      for (const goal of [900, 2000, 3500]) {
        const { suggested, lines } = run({ intent, goal, days: eaten(goal), weights: weighed(p / 100) });
        if (suggested !== null) assert.ok(suggested > goal && suggested <= goal + 150);
        assert.ok(lines.length);
      }
});
test("adjustment: the step has a minimum and a maximum", () => {
  assert.deepEqual([500, 1400, 2000, 2600, 9000].map(step), [50, 50, 100, 150, 150]);
  assert.equal(run({ weights: weighed(-0.4) }).suggested, 2100);
});
test("adjustment: a fast drop warns even without enough data and never asks for less", () => {
  for (const intent of Object.keys(intents)) {
    const x = run({ intent, weights: weighed(-0.71) });
    assert.ok(x.alert && x.kind === "up" && /nutricionista ou médico/.test(x.lines[1]));
  }
  assert.ok(!run({ weights: weighed(-0.7) }).alert);
  for (const extra of [{ goal: null }, { days: [] }, { goalDay: day(5) }]) {
    const x = run({ weights: weighed(-2), ...extra });
    assert.ok(x.alert && x.suggested === null);
  }
});
test("adjustment: missing data is explained and never guessed", () => {
  assert.equal(run({ days: eaten(2000, range(1, 9)) }).kind, "missing");
  const gap = run({ days: [...eaten(2000, range(1, 9)), { day: day(10), calories: null }] });
  assert.equal(gap.kind, "missing");
  assert.match(gap.lines.at(-1), /você tem 9/);
  // Several weighings in the same day are one day.
  const same = [1, 1, 1].map((n) => ({ day: day(n), kg: 80 }));
  const one = run({ weights: [...same, ...weighed(0).slice(3)] });
  assert.deepEqual([one.kind, one.weighings, one.rate], ["missing", [1, 3], null]);
  // Outside the two weeks nothing counts.
  assert.equal(run({ weights: weighed(0).map((x) => ({ ...x, day: shift(x.day, -14) })) }).weighings.join(), "0,0");
  assert.equal(run({ goal: null }).kind, "goal");
});
test("adjustment: a recent goal waits 14 days and today counts only when marked", () => {
  assert.equal(run({ goalDay: day(2) }).kind, "waiting");
  assert.equal(run({ goalDay: day(1) }).kind, "keep");
  assert.deepEqual(run().period, { from: day(1), to: day(14) });
  assert.deepEqual(run({ todayDone: true }).period, { from: day(2), to: today });
});
test("adjustment: the lowest goal is empty until a dietitian decides", () => {
  assert.equal(limits.lowGoal, null);
});
test("adjustment: below the lowest goal it neither keeps nor suggests, and still warns about a fast drop", () => {
  try {
    limits.lowGoal = 1000; // made up, only for this test
    for (const intent of Object.keys(intents))
      for (let p = -300; p <= 300; p++) {
        const x = run({ intent, goal: 999, days: eaten(999), weights: weighed(p / 100) });
        assert.deepEqual([x.kind, x.suggested, x.alert], ["low", null, p < -70]);
      }
    const fast = run({ goal: 900, weights: weighed(-1) });
    assert.match(fast.lines[1], /queda rápida/);
    assert.match(fast.lines.at(-1), /900 kcal é baixa/);
    assert.ok(!fast.lines.join().includes("1.000"));
    assert.equal(run({ goal: 900, days: [] }).kind, "low");
    assert.equal(run({ goal: 1000, days: eaten(1000) }).kind, "keep");
    assert.equal(run({ goal: null }).kind, "goal");
  } finally {
    limits.lowGoal = null;
  }
});
test("adjustment: eating far from the goal gives no number", () => {
  assert.equal(run({ weights: weighed(-0.4), days: eaten(1699) }).kind, "far");
  assert.equal(run({ weights: weighed(-0.4), days: eaten(1700) }).kind, "up");
  assert.equal(run({ weights: weighed(-0.4), days: eaten(2301) }).suggested, null);
});
