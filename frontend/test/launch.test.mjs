import assert from "node:assert/strict";
import test from "node:test";
import { launchOptions, countLabel } from "../src/utils/launch.ts";
import { startPlan, totals } from "../src/utils/execution.ts";
import { analyze } from "../src/utils/analysis.ts";
import { numbers } from "../src/utils/plans.ts";

const move = {
  id: "supino",
  name: "Supino",
  tracking: "Carga e repetições",
  secondary: [],
  equipment: [],
};
const block = (id, weekdays) => ({
  id,
  name: id,
  weekdays,
  exercises: [{ exercise: move, sets: [{ kind: "work", repetitions: "8" }] }],
});
const plan = {
  id: "ficha",
  version: 4,
  name: "Minha semana",
  active: true,
  workouts: [
    block("B", [7]),
    block("A", [1, 4]),
    block("C", [1]),
    block("Livre", []),
  ],
};

test("selects all eligible blocks in local time without reordering the saved plan", () => {
  const before = structuredClone(plan);
  const monday = launchOptions(plan, new Date(2026, 11, 28, 0, 1));
  assert.deepEqual(
    monday.today.map((w) => w.id),
    ["A", "C"],
  );
  assert.deepEqual(
    monday.blocks.map((w) => w.id),
    ["A", "C", "B", "Livre"],
  );
  assert.equal(monday.frequency, 3);
  assert.deepEqual(
    launchOptions(plan, new Date(2027, 0, 3)).today.map((w) => w.id),
    ["B"],
  );
  assert.deepEqual(launchOptions(plan, new Date(2026, 11, 29)).today, []);
  assert.deepEqual(launchOptions(null, new Date()).blocks, []);
  assert.deepEqual(
    launchOptions({ ...plan, archivedAt: "2026-01-01" }, new Date()).blocks,
    [],
  );
  assert.deepEqual(plan, before);
});

test("manual launch copies the selected prescription and retains its plan and block identifiers", () => {
  let id = 0;
  const run = startPlan(plan, plan.workouts[0], () => String(++id), numbers);
  assert.equal(run.source.templateId, "B");
  assert.equal(run.source.planId, "ficha");
  assert.equal(run.items[0].targets[0].repetitions, 8);
  run.items[0].targets[0].repetitions = 2;
  assert.equal(plan.workouts[0].exercises[0].sets[0].repetitions, "8");
});

test("session includes 1,240 kg of warmups while performance excludes warmups and assisted sets", () => {
  const run = startPlan(
    plan,
    plan.workouts[0],
    () => crypto.randomUUID(),
    numbers,
  );
  run.ended = run.started + 60000;
  const set = (weightKg, repetitions, extra = {}) => ({
    id: crypto.randomUUID(),
    done: true,
    data: { kind: "warmup", weightKg, repetitions, ...extra },
  });
  run.items[0].sets = [
    set(60, 12),
    set(65, 8),
    set(60, 12, { kind: "work", assistanceKg: 10 }),
  ];
  assert.equal(totals(run).volume, 1240);
  assert.equal(totals(run).warmupVolume, 1240);
  assert.equal(totals(run).workVolume, null);
  assert.equal(analyze([{ run, revision: 1 }]).volume, null);
  run.items[0].sets.push(set(40, 5, { kind: "work" }));
  assert.equal(totals(run).volume, 1440);
  assert.equal(totals(run).workVolume, 200);
  assert.equal(analyze([{ run, revision: 1 }]).volume, 200);
  assert.equal(countLabel(1, "dia"), "1 dia");
  assert.equal(
    countLabel(19, "série não realizada", "séries não realizadas"),
    "19 séries não realizadas",
  );
});
