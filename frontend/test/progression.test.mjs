import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { training } from "../src/utils/local.ts";
import { startPlan } from "../src/utils/execution.ts";
import { numbers } from "../src/utils/plans.ts";
import {
  afterWorkout,
  backToPlan,
  loadStore,
  outdated,
  parseValues,
  rowFor,
  todayState,
  typed,
  applyToday,
  valuesText,
} from "../src/utils/progression.ts";

const weight = "Carga e repetições";
const move = (id) => ({ id, name: id, tracking: weight, secondary: [], equipment: [], muscleGroup: null });
const target = (kind, weightKg) => ({ kind, repetitions: 8, maxReps: 12, weightKg, restSeconds: 90 });
const plan = () => ({
  id: "P", version: 3, name: "Ficha", description: "", goal: "", notes: "", split: "", available: [1],
  workouts: [
    {
      id: "W", name: "A", notes: "", weekdays: [1],
      exercises: [
        { exercise: move("bar"), notes: "", sets: [target("warmup", 20), target("work", 40), target("work", 40)] },
        { exercise: move("row"), notes: "", sets: [target("work", 30)] },
      ],
    },
  ],
});
const up = (extra) => ({
  exerciseId: "bar", basedOn: [{ workoutId: "old", at: new Date(5000).toISOString() }], action: "up", reason: "top",
  text: "Suba", options: [{ kind: "up", set: { weightKg: 42.5 } }], planned: { weightKg: 40 }, step: 2.5, ...extra,
});
const answer = (row = up(), planVersion = 3) => ({
  status: "ready", version: 2, notice: "n", planId: "P", planVersion, workouts: [{ workoutId: "W", exercises: [row] }],
});
const start = () => JSON.parse(JSON.stringify(startPlan(plan(), plan().workouts[0], randomUUID, numbers)));
const done = (data = { kind: "work", weightKg: 40, repetitions: 12 }) => ({ id: randomUUID(), done: true, data });
const local = (run, pending = []) => ({ run, revision: 1, pending });
const fail = (status) => Object.assign(Error("x" + status), { status });

test("values: text, typing with comma, limits and missing numbers", () => {
  assert.equal(valuesText({ weightKg: 42.5 }), "42,5 kg");
  assert.equal(valuesText({ weightKg: null }), "sem carga");
  assert.equal(valuesText({ weightKg: 0 }), "0 kg");
  assert.equal(valuesText({ repetitions: 10, maxReps: 14 }), "10 a 14 repetições");
  assert.equal(valuesText({ seconds: 35 }), "35 segundos");
  assert.equal(valuesText({ assistanceKg: 10 }), "10 kg de ajuda");
  assert.deepEqual(typed({ weightKg: 42.5 }), { weightKg: "42,5" });
  assert.deepEqual(parseValues({ weightKg: "41,25" }, weight), { weightKg: 41.25 });
  for (const bad of ["", "-1", "abc", "2001", "1,234"])
    assert.throws(() => parseValues({ weightKg: bad }, weight));
  assert.throws(() => parseValues({ repetitions: "15", maxReps: "12" }, weight));
  assert.throws(() => parseValues({ repetitions: "8", maxReps: "" }, weight));
});
test("the suggestion belongs to the same plan, workout and exercise, done once", () => {
  const run = start();
  const [item] = run.items;
  assert.equal(rowFor(answer(), run, item).row.exerciseId, "bar");
  assert.equal(rowFor(null, run, item), null);
  assert.equal(rowFor({ status: "unavailable" }, run, item), null);
  assert.equal(rowFor(answer(), run, run.items[1]), null);
  assert.equal(rowFor({ ...answer(), planId: "X" }, run, item), null);
  assert.equal(rowFor(answer(), { ...run, source: undefined }, item), null);
  assert.equal(rowFor(answer(), { ...run, source: { ...run.source, templateId: "X" } }, item), null);
  assert.equal(rowFor(answer(), run, { ...item, replaces: "z" }), null);
  assert.equal(rowFor(answer(), run, { ...item, skipped: true }), null);
  assert.equal(rowFor(answer(), { ...run, items: [...run.items, { ...item, id: "z" }] }, item), null);
});
test("today: only work sets still open change, the plan copy stays and it goes back", () => {
  const run = start();
  run.items[0].sets = [done({ kind: "warmup", repetitions: 10 }), done()];
  const before = structuredClone(run);
  const next = applyToday(run, run.items[0].id, { weightKg: 42.5 });
  assert.deepEqual(run, before);
  assert.deepEqual(next.items[0].targets.map((t) => t.weightKg), [20, 40, 42.5]);
  assert.deepEqual([next.initial, next.items[1], next.items[0].sets], [run.initial, run.items[1], run.items[0].sets]);
  const state = (r) => todayState(r, r.items[0], ["weightKg"]);
  assert.deepEqual(state(run), { open: 1, values: { weightKg: 40 }, changed: false });
  assert.deepEqual(state(next), { open: 1, values: { weightKg: 42.5 }, changed: true });
  assert.deepEqual(backToPlan(next, run.items[0].id, ["weightKg"]), run);
  next.items[0].sets.push(done());
  assert.deepEqual(state(next), { open: 0, values: null, changed: false });
});
test("today: a plan without load goes back to no load", () => {
  const run = start();
  for (const list of [run.items[0].targets, run.initial[0].targets]) list.forEach((t) => delete t.weightKg);
  const next = applyToday(run, run.items[0].id, { weightKg: 30 });
  assert.equal(todayState(next, next.items[0], ["weightKg"]).changed, true);
  assert.deepEqual(backToPlan(next, run.items[0].id, ["weightKg"]), run);
});
test("a newer workout on this device hides the suggestion until the server knows it", () => {
  const run = start();
  run.items[0].sets = [done()];
  const place = { workoutId: "W", row: up() };
  const at = (ended, change = () => {}) => {
    const copy = structuredClone({ ...run, ended });
    change(copy);
    return outdated(place, [local(copy)]);
  };
  assert.equal(at(6000), true);
  assert.equal(at(5000), false);
  assert.equal(at(4000), false);
  assert.equal(at(null), false);
  assert.equal(at(6000, (r) => (r.source.templateId = "X")), false);
  assert.equal(at(6000, (r) => (r.items[0].sets[0].done = false)), false);
  assert.equal(at(6000, (r) => (r.items[0].sets[0].data.kind = "warmup")), false);
  assert.equal(outdated({ ...place, row: up({ basedOn: [] }) }, [local({ ...run, ended: 1 })]), true);
});
test("after the workout: waits for the server, then lists only what this workout led to", () => {
  const run = { ...start(), id: "new", ended: 6000 };
  run.items[0].sets = [done()];
  const mine = [local(run)];
  assert.deepEqual(afterWorkout(answer(), run, mine), { waiting: true, rows: [], known: true });
  const fresh = (extra) => answer(up({ basedOn: [{ workoutId: "new", at: new Date(6000).toISOString() }], ...extra }));
  assert.equal(afterWorkout(fresh(), run, mine).rows.length, 1);
  assert.equal(afterWorkout(fresh({ action: "keep", options: [] }), run, mine).rows.length, 0);
  // An older summary does not offer what a later workout decided.
  const later = answer(up({ basedOn: [{ workoutId: "later", at: new Date(9000).toISOString() }] }));
  assert.deepEqual(afterWorkout(later, run, mine), { waiting: false, rows: [], known: true });
  assert.equal(afterWorkout({ status: "unavailable" }, run, mine).known, false);
});

function setup(remote) {
  const map = new Map();
  const db = {
    read: (k) => map.get(k) ?? null,
    write: (k, v) => void map.set(k, v),
    keys: (p) => [...map.keys()].filter((k) => k.startsWith(p)),
    remove: () => map.clear(),
  };
  const store = training(db, "a", randomUUID);
  const calls = [];
  const copy = { plan: plan() };
  const loads = loadStore(
    store,
    {
      load: remote.load,
      send: (path, body, key, method) => {
        calls.push({ path, body, key, method });
        return remote.send(path, body, key);
      },
    },
    randomUUID,
    (_, patch) => (copy.plan = patch(copy.plan)),
  );
  return { loads, calls, copy, db, place: { planId: "P", workoutId: "W", row: up() } };
}
test("saving: the same key after a lost reply, and the device copy follows without internet", async () => {
  let online = true,
    lost = true;
  const { loads, calls, copy, place } = setup({
    load: async () => {
      if (!online) throw fail(0);
      return answer();
    },
    send: async () => {
      online = false;
      if (lost) throw fail(0);
      return { id: "adj", planVersion: 4 };
    },
  });
  await loads.refresh("P");
  await assert.rejects(loads.save(place, "up", { weightKg: 41 }));
  assert.equal(copy.plan.version, 3);
  assert.equal(loads.read("P").workouts[0].exercises[0].action, "up");
  lost = false;
  await loads.save(place, "up", { weightKg: 41 });
  assert.equal(calls[0].key, calls[1].key);
  assert.deepEqual(calls[1].body, {
    version: 3, workoutId: "W", exerciseId: "bar", basedOn: "old", kind: "up", set: { weightKg: 41 },
  });
  const now = loads.read("P");
  assert.equal(now.planVersion, 4);
  assert.deepEqual(now.workouts[0].exercises[0].saved, { id: "adj", before: { weightKg: 40 }, after: { weightKg: 41 } });
  assert.deepEqual(now.workouts[0].exercises[0].options, []);
  assert.equal(copy.plan.version, 4);
  assert.deepEqual(copy.plan.workouts[0].exercises[0].sets.map((s) => s.weightKg), [20, 41, 41]);
  assert.equal(copy.plan.workouts[0].exercises[1].sets[0].weightKg, 30);
  // The next workout started offline already uses the new target.
  const run = startPlan(copy.plan, copy.plan.workouts[0], randomUUID, numbers);
  assert.equal(run.items[0].targets[1].weightKg, 41);
});
test("undo: returns the earlier value, also when it was empty", async () => {
  const row = up({ saved: { id: "adj", before: { weightKg: null }, after: { weightKg: 40 } }, options: [] });
  const { loads, calls, copy, place } = setup({
    load: async () => answer(row),
    send: async () => ({ id: "adj", planVersion: 4 }),
  });
  await loads.refresh("P");
  await loads.undo({ ...place, row });
  assert.deepEqual(calls[0].body, { version: 3, adjustmentId: "adj" });
  const [first] = copy.plan.workouts[0].exercises;
  assert.deepEqual(first.sets.map((s) => s.weightKg), [20, null, null]);
  assert.equal(numbers(first.sets[1], weight).weightKg, undefined);
});
test("a plan changed elsewhere is refused, read again and never merged", async () => {
  let version = 3;
  const { loads, copy, place } = setup({
    load: async () => answer(up(), version),
    send: async () => {
      version = 9;
      throw fail(409);
    },
  });
  await loads.refresh("P");
  await assert.rejects(loads.save(place, "up", { weightKg: 41 }), /409/);
  assert.equal(loads.read("P").planVersion, 9);
  assert.deepEqual(copy.plan, plan());
});
test("an older local copy of the plan is left alone", async () => {
  const { loads, copy, place } = setup({
    load: async () => answer(up(), 7),
    send: async () => ({ id: "adj", planVersion: 8 }),
  });
  await loads.refresh("P");
  await loads.save(place, "up", { weightKg: 41 });
  assert.deepEqual(copy.plan, plan());
});
test("reading: a late answer never replaces a newer one, 404 turns it off and no connection keeps the copy", async () => {
  const waiting = [];
  const { loads } = setup({ load: () => new Promise((ok, no) => waiting.push({ ok, no })) });
  const a = loads.refresh("P"),
    b = loads.refresh("P");
  waiting[1].ok(answer(up(), 5));
  await b;
  waiting[0].ok(answer(up(), 4));
  await a;
  assert.equal(loads.read("P").planVersion, 5);
  const c = loads.refresh("P");
  waiting[2].no(fail(0));
  await assert.rejects(c);
  assert.equal(loads.read("P").planVersion, 5);
  const d = loads.refresh("P");
  waiting[3].no(fail(404));
  await d;
  assert.deepEqual(loads.read("P"), { status: "unavailable" });
});
test("refusing lasts until the exercise is done again, and is erased with the account", () => {
  const { loads, db, place } = setup({});
  assert.equal(loads.refused(place), false);
  loads.refuse(place);
  assert.equal(loads.refused(place), true);
  assert.equal(loads.refused({ ...place, workoutId: "other" }), false);
  const next = up({ basedOn: [{ workoutId: "next", at: new Date(9000).toISOString() }] });
  assert.equal(loads.refused({ ...place, row: next }), false);
  assert.ok(db.keys("").every((k) => k.startsWith("fit5:a:")));
});
