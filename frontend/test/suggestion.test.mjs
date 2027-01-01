import test from "node:test";
import assert from "node:assert/strict";
import { payload } from "../src/utils/plans.ts";
import { chosen, minutesOf, missingText, optionsFor, setText, swapTo, toPlan } from "../src/utils/suggestion.ts";

const reps = { kind: "work", repetitions: 8, maxReps: 12, rir: 2, restSeconds: 90 };
const body = { ...reps, bodyweight: true };
const hold = { kind: "work", seconds: 30, restSeconds: 60 };
const move = (id, seconds, tracking = "Carga e repetições") => ({
  exerciseId: id,
  name: "Exercício " + id,
  muscleGroup: "Peitoral",
  secondary: [],
  equipment: ["Halteres"],
  tracking,
  seconds,
  why: ["Treina peito"],
});
const b = { ...move("b", 400), set: reps },
  c = { ...move("c", 700, "Peso corporal e repetições"), set: body };
const answer = {
  status: "ready",
  version: 1,
  notice: "",
  warmup: 300,
  warnings: [],
  reasons: [],
  weekly: [],
  draft: {
    name: "Sugestão: Massa muscular",
    description: "Sugestão do app",
    goal: "Massa muscular",
    notes: "",
    split: "Full Body",
    available: [1, 4],
    workouts: [
      {
        name: "Corpo inteiro A",
        weekdays: [1],
        exercises: [
          { exerciseId: "a", sets: [reps, reps, reps] },
          { exerciseId: "d", sets: [reps, reps] },
          { exerciseId: "p", sets: [hold, hold] },
        ],
      },
    ],
  },
  explain: [
    {
      minutes: 20,
      exercises: [
        { ...move("a", 400), options: [b, c] },
        { ...move("d", 300), options: [b, c] },
        { ...move("p", 200, "Tempo"), options: [] },
      ],
    },
  ],
};
const ids = (list) => list.map((x) => x.exerciseId);

test("suggestion: swaps never repeat an exercise in the day and can be undone", () => {
  assert.deepEqual(ids(optionsFor(answer, {}, 0, 0)), ["b", "c"]);
  const swaps = swapTo(answer, {}, 0, 0, "b");
  assert.equal(chosen(answer, swaps, 0, 0).name, "Exercício b");
  // "b" is taken, and the first suggestion is offered again.
  assert.deepEqual(ids(optionsFor(answer, swaps, 0, 0)), ["a", "c"]);
  assert.deepEqual(ids(optionsFor(answer, swaps, 0, 1)), ["c"]);
  assert.deepEqual(optionsFor(answer, swaps, 0, 2), []);
  assert.deepEqual(swapTo(answer, swaps, 0, 0, "a"), {});
  // Something the server did not offer is ignored.
  assert.equal(chosen(answer, { "0-0": "x" }, 0, 0).exerciseId, "a");
});
test("suggestion: time follows the swaps", () => {
  assert.equal(minutesOf(answer, {}, 0), 20);
  assert.equal(minutesOf(answer, swapTo(answer, {}, 0, 0, "c"), 0), 25);
});
test("suggestion: becomes a plan the editor accepts, with the metric of the swapped exercise and no load", () => {
  const plan = toPlan(answer, swapTo(answer, {}, 0, 0, "c"), { goal: "hypertrophy" });
  assert.equal(plan.goal, "Ganhar massa muscular");
  assert.equal(plan.id, undefined);
  const sent = payload(plan).workouts[0];
  assert.deepEqual(ids(sent.exercises), ["c", "d", "p"]);
  assert.equal(sent.exercises[0].sets.length, 3);
  assert.deepEqual(
    [sent.exercises[0].sets[0].bodyweight, sent.exercises[0].sets[0].maxReps, sent.exercises[0].sets[0].weightKg],
    [true, 12, undefined],
  );
  assert.deepEqual([sent.exercises[2].sets[0].seconds, sent.exercises[2].sets[0].repetitions], [30, undefined]);
  // Editing one set must not change the others.
  plan.workouts[0].exercises[0].sets[0].repetitions = "5";
  assert.equal(plan.workouts[0].exercises[0].sets[1].repetitions, "8");
});
test("suggestion: texts", () => {
  assert.equal(setText(3, reps), "3 × 8 a 12 repetições · descanso de 90 s");
  assert.equal(setText(2, hold), "2 × 30 s · descanso de 60 s");
  assert.equal(missingText(["goal"]), "Falta informar: objetivo principal.");
  assert.equal(
    missingText(["goal", "days", "minutes"]),
    "Falta informar: objetivo principal, dias disponíveis e tempo por treino.",
  );
});
