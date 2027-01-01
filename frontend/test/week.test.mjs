import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { training } from "../src/utils/local.ts";
import { loadStore } from "../src/utils/progression.ts";
import { onDay, shiftPlan, weekRule, weekState, weekStore } from "../src/utils/week.ts";

const block = (id, weekdays, group) => ({
  id, name: "Treino " + id, notes: "", weekdays,
  exercises: [{ exercise: { id: "x" + id, name: "x", muscleGroup: group, secondary: [], equipment: [] }, notes: "", sets: [] }],
});
const plan = (extra) => ({
  id: "P", version: 3, name: "Ficha", available: [1, 3, 5],
  workouts: [block("A", [1], "Peito"), block("B", [3], "Costas"), block("C", [5], "Pernas")],
  ...extra,
});
// Monday is 28 December 2026. The four weeks before it start on 30 November.
const at = (date, hour = 18) => new Date(date + "T" + String(hour).padStart(2, "0") + ":00:00");
const thursday = at("2026-12-31", 10);
const did = (workoutId, date, id = randomUUID()) => ({ id, workoutId, at: at(date).toISOString() });
const answer = (done = [], extra = {}, top = {}) => ({
  status: "ready", version: 2, notice: "", planId: "P", planVersion: 3, workouts: [],
  week: { asOf: thursday.toISOString(), since: at("2026-11-01").toISOString(), done, ...extra },
  ...top,
});
const local = (templateId, date, extra = {}) => ({
  revision: 1, pending: [],
  run: {
    id: randomUUID(), started: +at(date), ended: +at(date, 19), source: { planId: "P", templateId },
    items: [{ sets: [{ done: true, data: {} }] }], ...extra,
  },
});
const none = { rows: {}, kept: {} };
const state = (done, { now = thursday, p = plan(), locals = [], choices = none, extra, top } = {}) =>
  weekState(p, answer(done, extra, top), locals, choices, now);
const missed = (...args) => state(...args).missed.map((x) => x.key);
const chosen = (rows, week = "2026-12-28", planId = "P") => ({ planId, week, rows, kept: {} });

test("missed: only past days of this week, never today or what comes next", () => {
  assert.deepEqual(missed([]), ["A|1", "B|3"]);
  assert.deepEqual(missed([], { now: at("2026-12-28", 23) }), []);
  assert.deepEqual(missed([], { now: at("2026-12-29", 0) }), ["A|1"]);
  // The week turns on Monday and nothing accumulates.
  assert.deepEqual(missed([], { now: at("2027-01-03", 23) }), ["A|1", "B|3", "C|5"]);
  assert.deepEqual(missed([], { now: at("2027-01-04", 0) }), []);
  // Workouts without a day or without exercises are left out.
  const p = plan({ workouts: [block("A", [], "Peito"), { ...block("B", [3], "x"), exercises: [] }] });
  assert.deepEqual(missed([], { p }), []);
});
test("missed: a workout done on any day of the week counts, from the server or this device, once", () => {
  assert.deepEqual(missed([did("A", "2026-12-28")]), ["B|3"]);
  assert.deepEqual(missed([did("A", "2026-12-30")]), ["B|3"]);
  // Last week's workout, another plan and a loose workout do not cover it.
  assert.deepEqual(missed([did("A", "2026-12-27"), did("Z", "2026-12-28"), did(null, "2026-12-28")]), ["A|1", "B|3"]);
  assert.deepEqual(missed([], { locals: [local("A", "2026-12-29")] }), ["B|3"]);
  for (const extra of [{ ended: null }, { items: [{ sets: [{ done: false }] }] }, { source: undefined }, { source: { planId: "Q", templateId: "A" } }])
    assert.deepEqual(missed([], { locals: [local("A", "2026-12-28", extra)] }), ["A|1", "B|3"]);
  // Twice a week: one workout covers one day, and the same workout on both sides counts once.
  const p = plan({ workouts: [block("A", [1, 3], "Peito")] });
  const same = local("A", "2026-12-29");
  assert.deepEqual(missed([did("A", "2026-12-29", same.run.id)], { p, locals: [same] }), ["A|3"]);
  assert.deepEqual(missed([did("A", "2026-12-30")], { p }), ["A|1"]);
  assert.deepEqual(missed([did("A", "2026-12-30"), did("A", "2026-12-29")], { p }), []);
  assert.deepEqual(missed([did("A", "2026-12-30"), did("A", "2026-12-30")], { p }), []);
});
test("missed: days before the plan had this schedule are not charged", () => {
  const since = (d) => missed([], { extra: { since: at(d).toISOString() } });
  assert.deepEqual(since("2026-12-27"), ["A|1", "B|3"]);
  assert.deepEqual(since("2026-12-28"), ["B|3"]);
  assert.deepEqual(since("2026-12-31"), []);
});
test("nothing without the answer of this version of the plan", () => {
  for (const top of [{ planVersion: 4 }, { planId: "Q" }, { week: undefined }, { status: "unavailable" }])
    assert.equal(state([], { top }), null);
  assert.equal(weekState(plan(), null, [], none, thursday), null);
});
test("days to fit in: free, best first, telling what repeats beside them", () => {
  const free = (done, options) => state(done, options).missed[0].free;
  // Chest: today and the weekend are free of it.
  assert.deepEqual(free([]), [{ day: 4, repeats: [] }, { day: 6, repeats: [] }, { day: 7, repeats: ["Peito"] }]);
  // Legs on Friday: both days beside it repeat, and Sunday is beside the next Monday.
  const p = plan({ workouts: [block("A", [1], "Peito"), block("B", [3], "Pernas"), block("C", [5], "Pernas")] });
  assert.deepEqual(free([did("A", "2026-12-28")], { p }), [{ day: 7, repeats: [] }, { day: 4, repeats: ["Pernas"] }, { day: 6, repeats: ["Pernas"] }]);
  // What was really done yesterday counts, not what was planned for it.
  assert.deepEqual(free([did("B", "2026-12-28"), did("B", "2026-12-30")], { p: plan({ workouts: [block("A", [1], "Costas"), block("B", [3], "Costas")] }) })[0], { day: 5, repeats: [] });
  // Already trained today: today is not a free day. An available day comes before the others.
  assert.deepEqual(free([did(null, "2026-12-31")]).map((x) => x.day), [6, 7]);
  assert.deepEqual(free([], { p: plan({ available: [1, 3, 5, 6] }) })[0].day, 6);
  const full = plan({ workouts: [block("A", [1], "Peito"), block("B", [4, 5, 6, 7], "Costas")] });
  assert.deepEqual(free([], { p: full }), []);
});
test("choices: another day, asked again after it passes, skipped, and gone with the week", () => {
  const fit = (rows, options = {}) => {
    const x = state([], { choices: chosen(rows, options.week, options.planId), ...options });
    return [x.missed.map((y) => y.key), x.fitted.map((y) => y.key + ">" + y.to)];
  };
  assert.deepEqual(fit({ "A|1": 6 }), [["B|3"], ["A|1>6"]]);
  assert.deepEqual(fit({ "A|1": 4 }), [["B|3"], ["A|1>4"]]);
  assert.deepEqual(fit({ "A|1": 3 }), [["A|1", "B|3"], []]);
  assert.deepEqual(fit({ "A|1": "skip", "B|3": "skip" }), [[], []]);
  assert.deepEqual(fit({ "A|1": "skip" }, { week: "2026-12-21" }), [["A|1", "B|3"], []]);
  assert.deepEqual(fit({ "A|1": "skip" }, { planId: "Q" }), [["A|1", "B|3"], []]);
  // A day already taken by one of them is not offered to the other.
  assert.ok(!state([], { choices: chosen({ "A|1": 6 }) }).missed[0].free.some((x) => x.day === 6));
  // Changing the days of another workout restarts the count, but keeps what was already chosen.
  const today = { extra: { since: thursday.toISOString() } };
  assert.deepEqual(fit({ "A|1": 6 }, today), [[], ["A|1>6"]]);
  assert.deepEqual(fit({ "A|1": "skip" }, today), [[], []]);
  // Done earlier than chosen: nothing is left to do.
  assert.deepEqual(state([did("A", "2026-12-31")], { choices: chosen({ "A|1": 6 }) }).fitted, []);
});
test("today's plan, today's workout and an old reading are told", () => {
  const friday = at("2027-01-01");
  const x = state([did(null, "2027-01-01")], { now: friday });
  assert.deepEqual([x.plannedToday, x.trainedToday], ["Treino C", true]);
  assert.equal(x.stale, false);
  assert.equal(state([], { now: friday, extra: { asOf: at("2026-12-30").toISOString() } }).stale, true);
});

const mondays = ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21"];
const plus = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
// Monday and Friday always done. Wednesday only in the given weeks.
const weeks = (wednesdays = [], more = []) => [
  ...mondays.flatMap((m, i) => [did("A", m), did("C", plus(m, 4)), ...(wednesdays.includes(i) ? [did("B", plus(m, 2))] : [])]),
  ...more,
];
const now = at("2026-12-28", 10);
const habit = (done, options) => state(done, { now, ...options }).habit;
test("repeated miss: three of the last four whole weeks, only with enough weeks of this schedule", () => {
  const x = habit(weeks([1]));
  assert.deepEqual([x.key, x.from, x.count, x.usual], ["B|3", 3, 3, undefined]);
  assert.equal(habit(weeks()).count, 4);
  assert.equal(habit(weeks([1, 2])), null);
  const since = (d) => habit(weeks(), { extra: { since: at(d).toISOString() } });
  assert.ok(since("2026-11-29"));
  assert.equal(since("2026-11-30"), null);
  // Read before the last week ended: another phone may still have sent something.
  assert.equal(habit(weeks(), { extra: { asOf: at("2026-12-27").toISOString() } }), null);
  assert.equal(habit([]), null);
});
test("repeated miss: a break and a day used by another workout are not a problem of the day", () => {
  // Two whole weeks away: only two weeks remain to look at.
  const away = weeks().filter((x) => x.at > at("2026-12-13").toISOString());
  assert.equal(habit(away), null);
  const swapped = weeks([], [did("C", plus(mondays[0], 2)), did(null, plus(mondays[1], 2))]);
  assert.equal(habit(swapped), null);
});
test("repeated miss: waits for this week's missed workouts, and for four weeks after a refusal", () => {
  assert.equal(state(weeks(), { now: thursday }).habit, null);
  assert.ok(state(weeks(), { now: thursday, choices: chosen({ "A|1": "skip", "B|3": "skip" }) }).habit);
  const kept = (week) => habit(weeks(), { choices: { rows: {}, kept: { "B|3": week } } });
  assert.equal(kept("2026-12-28"), null);
  assert.equal(kept("2026-12-07"), null);
  assert.ok(kept("2026-11-30"));
});
test("repeated miss: the day already used comes first, then the ones that repeat nothing", () => {
  assert.deepEqual(habit(weeks()).free.map((x) => x.day), [2, 4, 6, 7]);
  const thursdays = [0, 1].map((i) => did("B", plus(mondays[i], 3)));
  const x = habit(weeks([], thursdays));
  assert.deepEqual([x.usual, x.free[0].day], [4, 4]);
  // Tuesday and Sunday are beside Monday's chest.
  const p = plan({ workouts: [block("A", [1], "Peito"), block("B", [3], "Peito"), block("C", [5], "Pernas")] });
  assert.deepEqual(habit(weeks(), { p }).free.map((y) => [y.day, y.repeats.length]), [[4, 0], [6, 0], [2, 1], [7, 1]]);
  const full = plan({ workouts: [...plan().workouts, block("D", [2, 4, 6, 7], "Ombros")] });
  assert.equal(habit(weeks(), { p: full }), null);
});
test("random weeks: never charges the future, never offers a taken day, same answer for the same data", () => {
  let seed = 7;
  const random = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 5000; i++) {
    const owner = Array.from({ length: 7 }, () => random(4));
    const p = plan({
      workouts: ["A", "B", "C"].map((id, j) =>
        block(id, owner.flatMap((x, d) => (x === j ? [d + 1] : [])), ["Peito", "Costas"][random(2)])),
    });
    const moment = new Date(2026, 11, 28 + random(7), random(24));
    const done = Array.from({ length: random(25) }, () =>
      did(["A", "B", "C", null][random(4)], plus("2026-11-25", random(40)))).filter((x) => x.at < moment.toISOString());
    const choices = chosen(Object.fromEntries(p.workouts.flatMap((w) => w.weekdays.map((d) => [w.id + "|" + d, [1 + random(7), "skip", undefined][random(3)]]))));
    const x = state(done, { p, now: moment, choices });
    assert.deepEqual(state(done, { p, now: moment, choices }), x);
    for (const m of [...x.missed, ...x.fitted]) assert.ok(m.day < x.weekday);
    for (const f of x.fitted) assert.ok(f.to >= x.weekday);
    for (const m of x.missed)
      for (const f of m.free) assert.ok(f.day >= x.weekday && owner[f.day - 1] === 3 && !x.fitted.some((y) => y.to === f.day));
    if (x.habit) {
      assert.ok(x.habit.count >= 3 && x.habit.count <= 4 && x.habit.free.length);
      for (const f of x.habit.free) assert.equal(owner[f.day - 1], 3);
    }
    for (const w of p.workouts) {
      const due = w.weekdays.filter((d) => d < x.weekday).length,
        open = [...x.missed, ...x.fitted].filter((m) => m.block.id === w.id).length;
      assert.ok(open <= due);
    }
  }
});

function setup(send) {
  const map = new Map();
  const store = training(
    { read: (k) => map.get(k) ?? null, write: (k, v) => void map.set(k, v), keys: () => [], remove: () => map.clear() },
    "a",
    randomUUID,
  );
  return { map, store, send };
}
test("choices are kept in this device and account, and older weeks are dropped", () => {
  const { map, store } = setup();
  const week = weekStore(store);
  week.choose("P", "2026-12-28", { "A|1": 6, "B|3": "skip" });
  week.keep("B|3", "2026-12-28");
  week.close("m");
  week.choose("P", "2026-12-28", { "A|1": null });
  assert.deepEqual(week.read(), { planId: "P", week: "2026-12-28", rows: { "B|3": "skip" }, kept: { "B|3": "2026-12-28" }, closed: "m" });
  week.choose("P", "2027-01-04", { "A|1": 2 });
  assert.deepEqual([week.read().rows, week.read().kept], [{ "A|1": 2 }, { "B|3": "2026-12-28" }]);
  assert.deepEqual([...map.keys()], ["fit5:a:week"]);
});
test("moving the day: one key after a lost reply, the device copy follows, and undo brings it back", async () => {
  const { store } = setup();
  const calls = [];
  let lost = true,
    copy = plan(),
    online = true;
  const loads = loadStore(
    store,
    {
      load: async () => {
        if (!online) throw Error("offline");
        return answer();
      },
      send: async (path, body, key) => {
        calls.push({ path, body, key });
        online = false;
        if (lost) throw Error("offline");
        return { id: "m", planVersion: body.version + 1 };
      },
    },
    randomUUID,
    (_, patch) => (copy = patch(copy)),
  );
  await loads.refresh("P");
  await assert.rejects(loads.moveDay("P", "B", 3, 4));
  assert.deepEqual(copy, plan());
  lost = false;
  await loads.moveDay("P", "B", 3, 4);
  assert.equal(calls[0].key, calls[1].key);
  assert.deepEqual([calls[1].path, calls[1].body], ["/P/days", { version: 3, workoutId: "B", from: 3, to: 4, rule: weekRule }]);
  assert.deepEqual([copy.version, copy.available, copy.workouts[1].weekdays], [4, [1, 3, 4, 5], [4]]);
  const moved = { id: "m", workoutId: "B", from: 3, to: 4 };
  const { week, planVersion } = loads.read("P");
  assert.deepEqual([planVersion, week.moved], [4, moved]);
  // The new schedule starts now: nothing earlier is charged to it.
  const after = (choices) => weekState(copy, loads.read("P"), [], choices, new Date());
  assert.deepEqual([after(none).missed, after(none).habit, after(none).moved], [[], null, moved]);
  assert.equal(after({ ...none, closed: "m" }).moved, undefined);
  await loads.undoDay("P", moved);
  assert.deepEqual(calls[2].body, { version: 4, changeId: "m" });
  assert.deepEqual([copy.version, copy.workouts[1].weekdays, loads.read("P").week.moved], [5, [3], undefined]);
});
test("days: names and the same change as the server", () => {
  assert.deepEqual([1, 6, 7].map(onDay), ["na segunda", "no sábado", "no domingo"]);
  const p = plan({ workouts: [block("A", [1, 5], "x")] });
  assert.deepEqual(shiftPlan(p, "A", 1, 6).workouts[0].weekdays, [5, 6]);
  assert.deepEqual(p.workouts[0].weekdays, [1, 5]);
});
