import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  dayChange,
  move,
  newItem,
  numbers,
  payload,
  retryKeys,
  suggestedDays,
  summary,
  timeNote,
  workoutSeconds,
} from "../src/utils/plans.ts";
const moveA = {
  id: "a",
  name: "Supino",
  muscleGroup: "Peito",
  secondary: ["Tríceps"],
  tracking: "Carga e repetições",
};
const block = {
  name: "A",
  weekdays: [],
  exercises: [
    { ...newItem(moveA), sets: [{ kind: "work", weightKg: "12,5", seconds: "30", restSeconds: "60" }] },
  ],
};
const draft = { ...blank(), name: "Ficha", workouts: [block, { ...block, name: "B", exercises: [] }] };
test("schedule reuses blocks and distinguishes rest from unassigned availability", () => {
  let p = dayChange(dayChange(draft, 1, 0), 3, 0);
  assert.deepEqual(p.workouts[0].weekdays, [1, 3]);
  const result = summary(p);
  assert.equal(result.count, 1);
  assert.equal(result.weekly, 2);
  assert.equal(result.duration, 180);
  assert.equal(result.groups.get("Tríceps").direct, 0);
  assert.equal(result.groups.get("Tríceps").secondary, 2);
  assert.equal(result.groups.get("Peito").days.size, 2);
  p = dayChange(p, 3, 1);
  assert.deepEqual(p.workouts[0].weekdays, [1]);
  assert.equal(summary(p).duration, null);
  p = dayChange(dayChange(p, 3, -1), 1, -2);
  assert.deepEqual(p.available, [3]);
  assert.equal(summary(p).days, 0);
});
test("profile days are offered only to a new plan without its own schedule", () => {
  const wanted = [5, 1, 3];
  assert.deepEqual(suggestedDays(blank(), wanted), [1, 3, 5]);
  assert.deepEqual(wanted, [5, 1, 3]);
  assert.deepEqual(suggestedDays(blank(), []), []);
  assert.deepEqual(suggestedDays({ ...blank(), id: "saved" }, wanted), []);
  assert.deepEqual(suggestedDays({ ...blank(), available: [2] }, wanted), []);
  assert.deepEqual(suggestedDays(dayChange(draft, 2, 0), wanted), []);
  // Accepted days stay free until the person assigns a workout, and reach the API unchanged.
  const accepted = { ...draft, available: suggestedDays(draft, wanted) };
  assert.equal(summary(accepted).days, 0);
  assert.deepEqual(payload(accepted).available, [1, 3, 5]);
});
test("profile time is compared only when every set has data", () => {
  assert.equal(workoutSeconds(block), 90);
  assert.equal(timeNote(block, null), "");
  assert.match(timeNote(block, 60), /^Estimativa de 2 min, dentro dos 60 min/);
  const long = { ...block, exercises: [{ ...block.exercises[0], sets: Array(50).fill(block.exercises[0].sets[0]) }] };
  assert.match(timeNote(long, 60), /^Estimativa de 75 min, 15 min acima dos 60 min/);
  assert.match(timeNote({ ...long }, 75), /dentro dos 75 min/);
  for (const sets of [[], [{ kind: "work", restSeconds: "60" }], [{ kind: "work", seconds: "30" }]]) {
    const incomplete = { ...block, exercises: [...block.exercises, { ...block.exercises[0], sets }] };
    assert.equal(workoutSeconds(incomplete), null);
    assert.match(timeNote(incomplete, 60), /informe execução e descanso/);
  }
  assert.equal(timeNote({ ...block, exercises: [] }, 45), "Seu perfil reserva 45 min por treino.");
});
test("multiple selection, reorder, replacement discards targets, strict payload", () => {
  const items = [...block.exercises, newItem({ ...moveA, id: "b" })];
  const reordered = move(items, 1, -1);
  assert.equal(reordered[0].exercise.id, "b");
  const body = payload({ ...draft, workouts: [{ ...block, exercises: reordered }] });
  assert.equal(body.workouts[0].exercises[1].sets[0].weightKg, 12.5);
  assert.deepEqual(body.workouts[0].exercises[0].sets, []);
  assert.equal(body.workouts[0].exercises[1].exercise, undefined);
  assert.throws(() => payload(blank()));
});
test("per-set validation, ranges and modes", () => {
  assert.throws(() => numbers({ repetitions: "10", maxReps: "8" }));
  assert.throws(() => numbers({ weightKg: "10", bodyweight: true }));
  assert.throws(() => numbers({ meters: "10" }, "Tempo"));
  assert.throws(() => numbers({ rir: "1.5" }));
  assert.equal(numbers({ seconds: "40" }, "Tempo").seconds, 40);
  assert.equal(numbers({ assistanceKg: "3,5" }, "Assistência e repetições").assistanceKg, 3.5);
});
test("network retry retains operation key, success rotates, accounts isolated", async () => {
  let n = 0;
  const uuid = () => String(++n),
    a = retryKeys(uuid),
    b = retryKeys(uuid);
  const fail = async (k) => {
    throw Error(k);
  };
  await assert.rejects(a("/plans", draft, fail), /1/);
  assert.equal(await b("/plans", draft, async (k) => k), "2");
  assert.equal(await a("/plans", draft, async (k) => k), "1");
  assert.equal(await a("/plans", draft, async (k) => k), "3");
});

test("a confirmed replay after a dropped response cannot become a new create", async () => {
  let seq = 0;
  const send = retryKeys(() => String(++seq));
  await assert.rejects(
    send("/plans", draft, async () => {
      throw { status: 0 };
    }),
  );
  for (let i = 0; i < 2; i++)
    await assert.rejects(
      send("/plans", draft, async (key) => {
        assert.equal(key, "1");
        throw Object.assign(Error("conflict"), { status: 409 });
      }),
      /conflict/,
    );
  assert.equal(seq, 1);
});
