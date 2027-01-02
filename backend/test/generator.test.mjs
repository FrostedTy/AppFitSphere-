import test from "node:test";
import assert from "node:assert/strict";
import { catalog, options } from "../src/catalog/data.js";
import { estimate, goals, groups, poolIds, suggest, version } from "../src/catalog/generator.js";

const byId = new Map(catalog.map((e) => [e.id, e]));
const key = (name) => catalog.find((e) => e.name === name).id;
const body = ["Peso corporal"];
const kits = {
  none: [],
  band: ["Elástico"],
  bar: ["Barra fixa"],
  dumbbells: ["Halteres"],
  bench: ["Halteres", "Banco reto"],
  kettlebell: ["Kettlebell"],
  barbell: ["Barra reta", "Rack", "Banco reto"],
  machines: ["Máquina", "Polia"],
  gym: ["Halteres", "Barra reta", "Barra W", "Rack", "Banco reto", "Banco inclinado", "Polia", "Máquina", "Smith"],
  all: options.equipment,
};
const weeks = [[1], [7], [1, 4], [6, 7], [1, 3, 5], [1, 2, 3], [1, 2, 4, 5], [4, 5, 6, 7], [1, 2, 3, 4, 5], [1, 2, 4, 6, 7], [1, 2, 3, 4, 5, 6], [2, 3, 4, 5, 6, 7], [1, 2, 3, 4, 5, 6, 7]];
const base = { goal: "hypertrophy", experience: "Intermediário", days: [1, 3, 5], minutes: 60, equipment: kits.gym };
const codes = (r) => r.warnings.map((w) => w.code);
const names = (r) => r.explain.flatMap((w) => w.exercises.map((e) => e.name));

// Checks that hold for every plan, whatever the answers are.
function check(answers, r, denied = []) {
  const where = JSON.stringify(answers);
  assert.equal(r.status, "ready", where);
  const level = options.difficulty.indexOf(answers.experience);
  const own = [...body, ...answers.equipment];
  const count = Math.min(answers.days.length, 6);
  assert.equal(r.draft.workouts.length, count, where);
  assert.deepEqual(r.draft.workouts.flatMap((w) => w.weekdays), [...answers.days].sort().slice(0, count), where);
  r.draft.workouts.forEach((w, i) => {
    const ids = w.exercises.map((e) => e.exerciseId);
    assert.ok(ids.length, where);
    assert.equal(new Set(ids).size, ids.length, "repetido " + where);
    assert.deepEqual(r.explain[i].exercises.map((e) => e.exerciseId), ids, where);
    // Swaps follow the same rules and stay in the same group.
    for (const e of r.explain[i].exercises) {
      assert.ok(!e.options.some((x) => ids.includes(x.exerciseId)), where);
      assert.equal(new Set(e.options.map((x) => x.exerciseId)).size, e.options.length, where);
      for (const x of e.options) {
        const o = byId.get(x.exerciseId);
        assert.ok(!denied.includes(o.id) && o.equipment.every((k) => own.includes(k)), o.name + where);
        assert.ok(options.difficulty.indexOf(o.difficulty) <= level, o.name + where);
        assert.equal(x.why[0], e.why[0], o.name + where);
        assert.equal((o.tracking === "Tempo") === (x.set.seconds != null), true, o.name);
      }
    }
    assert.equal(r.warmup + r.explain[i].exercises.reduce((n, e) => n + e.seconds, 0) <= r.explain[i].minutes * 60, true);
    for (const { exerciseId, sets } of w.exercises) {
      const e = byId.get(exerciseId);
      assert.ok(!denied.includes(exerciseId), e.name + where);
      assert.ok(e.equipment.every((x) => own.includes(x)), e.name + where);
      assert.ok(options.difficulty.indexOf(e.difficulty) <= level, e.name + where);
      assert.ok(e.pattern !== "Salto" && !["Explosivo", "Mobilidade"].includes(e.movement), e.name);
      assert.ok(sets.length >= 2 && sets.length <= 4, where);
      // The load is never guessed.
      assert.ok(sets.every((s) => s.weightKg == null && s.addedKg == null && s.assistanceKg == null));
      assert.ok(sets.every((s) => (e.tracking === "Tempo") === (s.seconds != null)), e.name);
      assert.ok(sets.every((s) => s.restSeconds >= 60 && (s.seconds || s.maxReps >= s.repetitions)));
    }
    const seconds = estimate(
      w.exercises.map((x) => ({ exercise: byId.get(x.exerciseId), sets: x.sets.length, set: x.sets[0] })),
    );
    assert.equal(r.explain[i].minutes, Math.ceil(seconds / 60), where);
    if (seconds > answers.minutes * 60) assert.ok(codes(r).includes("over_time"), "tempo " + where);
  });
  const absent = r.warnings.find((w) => w.code === "missing")?.text ?? "";
  for (const g of r.weekly) {
    const sets = r.draft.workouts
      .flatMap((w) => w.exercises)
      .filter((x) => names(r).length && groupOf(r, x.exerciseId) === g.group)
      .reduce((n, x) => n + x.sets.length, 0);
    assert.equal(sets, g.sets, g.group + where);
    if (g.sets < g.lowest)
      assert.ok(codes(r).includes("low_volume") || absent.includes(g.group.toLowerCase()), g.group + where);
  }
}
const groupOf = (r, id) => {
  const text = r.explain.flatMap((w) => w.exercises).find((e) => e.exerciseId === id).why[0];
  return Object.values(groups).find((g) => text === "Treina " + g.label.toLowerCase()).label;
};

test("generator: every combination respects equipment, level, time and weekly sets", () => {
  let plans = 0;
  for (const goal of Object.keys(goals))
    for (const experience of options.difficulty)
      for (const days of weeks)
        for (const minutes of [10, 20, 30, 45, 60, 90, 240])
          for (const equipment of Object.values(kits)) {
            const answers = { goal, experience, days, minutes, equipment };
            check(answers, suggest(answers));
            plans++;
          }
  console.log("Fichas conferidas", plans);
});
test("generator: list is a reviewed part of the catalog and unsafe choices stay out", () => {
  assert.ok(poolIds.length >= 80 && poolIds.every((id) => byId.has(id)));
  for (const days of weeks)
    for (const equipment of [kits.bar, kits.all]) {
      const list = names(suggest({ ...base, experience: "Iniciante", days, equipment }));
      for (const hard of ["Barra fixa pronada", "Barra fixa supinada", "Flexão de braços", "Supino no chão com halteres"])
        assert.ok(!list.includes(hard), hard);
    }
});
test("generator: realistic pull-ups and no near-duplicate rows", () => {
  const bar = suggest({ ...base, goal: "endurance", equipment: kits.bar });
  const pullUps = bar.draft.workouts
    .flatMap((w) => w.exercises)
    .filter((x) => byId.get(x.exerciseId).equipment.includes("Barra fixa"));
  assert.ok(pullUps.length && pullUps.every((x) => x.sets.every((s) => s.maxReps === 10)));
  const row = "Remada unilateral com halter sem banco";
  assert.ok(names(suggest({ ...base, equipment: kits.dumbbells })).includes(row));
  assert.ok(!names(suggest({ ...base, days: [1, 2, 4, 5], equipment: kits.bench })).includes(row));
});
test("generator: same answers give the same plan, in any order", () => {
  const first = suggest(base);
  assert.deepEqual(suggest({ ...base, days: [5, 1, 3], equipment: [...kits.gym].reverse() }), first);
  assert.equal(first.version, version);
});
test("generator: asks for what is missing instead of guessing", () => {
  const empty = { goal: null, experience: null, days: [], minutes: null, equipment: null };
  assert.deepEqual(suggest(empty).missing, ["goal", "experience", "days", "minutes", "equipment"]);
  assert.deepEqual(suggest({ ...base, equipment: null }).missing, ["equipment"]);
  assert.equal(suggest({ ...base, equipment: [] }).status, "ready");
  assert.ok(!("draft" in suggest(empty)));
});
test("generator: blocked and unavailable exercises never appear; favorites break ties", () => {
  // Block whatever was chosen, over and over, until the options run out.
  const blocked = [];
  for (let i = 0; i < 40; i++) {
    const r = suggest(base, { blocked });
    if (r.status === "empty") break;
    if (!codes(r).includes("missing")) check(base, r, blocked);
    const ids = new Set(r.explain.flatMap((w) => w.exercises.map((e) => e.exerciseId)));
    assert.ok(ids.size && !blocked.some((id) => ids.has(id)));
    blocked.push(...ids);
  }
  assert.equal(suggest(base, { blocked }).status, "empty");
  assert.ok(codes(suggest(base, { blocked: poolIds.slice(0, 60) })).includes("missing"));

  const favorite = key("Supino inclinado na máquina");
  assert.ok(!names(suggest(base)).includes("Supino inclinado na máquina"));
  const liked = suggest(base, { favorites: [favorite] });
  const found = liked.explain[0].exercises.find((e) => e.exerciseId === favorite);
  assert.ok(found.why.includes("Está nos seus favoritos"));
  // Without the new home exercises, as in a database that was not updated, it still works and says so.
  const old = poolIds.filter((id) => !byId.get(id).sourceKey.startsWith("fitsphere:"));
  const home = { ...base, experience: "Iniciante", equipment: [] };
  const partial = suggest(home, { available: old });
  assert.match(partial.warnings.find((w) => w.code === "missing").text, /costas/);
  assert.ok(!names(suggest(home)).some((x) => !x) && !/costas/.test(JSON.stringify(suggest(home).warnings)));
});
test("generator: reasons describe the plan that was built", () => {
  const [split, rule, effort] = suggest({ ...base, goal: "strength", days: [1, 2, 4, 5] }).reasons;
  assert.match(split, /4 dias/);
  assert.match(rule, /8 a 12 .* 90 s.* 4 a 6 com 150 s/);
  assert.match(effort, /2 repetições/);
  // Without weights the low repetitions are not used, so they are not mentioned.
  const home = suggest({ ...base, goal: "strength", experience: "Iniciante", equipment: [] });
  assert.ok(!home.reasons[1].includes("principais") && home.reasons[2].includes("3 repetições"));
  const why = suggest({ ...base, equipment: kits.bench }).explain[0].exercises.map((e) => e.why[1]);
  assert.ok(why.includes("Usa o que você tem: halteres e banco reto"));
});
test("generator: warnings explain the limits of each plan", () => {
  const warned = (patch) => codes(suggest({ ...base, ...patch }));
  assert.deepEqual(warned({ minutes: 90 }), []);
  assert.ok(warned({ days: [2] }).includes("one_day"));
  assert.ok(warned({ days: [1, 2, 3, 4, 5, 6, 7] }).includes("rest_day"));
  assert.ok(warned({ days: [1, 2] }).includes("consecutive"));
  // Sunday and Monday are also in a row.
  assert.ok(warned({ days: [1, 7] }).includes("consecutive"));
  assert.ok(!warned({ days: [1, 2, 3, 4] }).includes("consecutive"));
  assert.ok(warned({ minutes: 30 }).includes("time_cut"));
  assert.ok(warned({ minutes: 20 }).includes("low_volume"));
  assert.ok(warned({ goal: "strength", minutes: 10 }).includes("over_time"));
  assert.ok(warned({ goal: "conditioning" }).includes("no_cardio"));
  assert.ok(warned({ goal: "strength", equipment: [] }).includes("no_load"));
  assert.ok(!warned({ goal: "strength" }).includes("no_load"));
});

test("the numbers in the lessons are the ones in the rules", async () => {
  const { lessons } = await import("../../frontend/src/data/lessons.ts");
  const { defaultStep, limits } = await import("../src/catalog/progression.js");
  const { goals } = await import("../src/catalog/generator.js");
  const textOf = (id) => {
    const x = lessons.find((y) => y.id === id);
    return [x.idea, ...x.apply, x.mistake].join("\n");
  };
  const kg = (x) => String(x).replace(".", ",") + " kg";
  const { reps, rest, weekly } = goals.hypertrophy;
  const has = (id, words) => assert.ok(textOf(id).includes(words), id + ": " + words);
  has("load", kg(defaultStep(["Halteres"])) + " nos halteres");
  has("load", kg(defaultStep(["Máquina"])) + " em barras e máquinas");
  has("load", reps.join(" a ") + " repetições");
  has("sets", reps.join(" a ") + " repetições");
  has("sets", rest + " segundos");
  has("sets", "cerca de " + weekly[1] + " séries por semana");
  has("missed", "até " + limits.pauseDays / 7 + " semanas");
});

test("the exercises kept in the app match the catalog", async () => {
  const { readFileSync } = await import("node:fs");
  const { build } = await import("../../frontend/scripts/build-exercises.mjs");
  const saved = readFileSync(new URL("../../frontend/src/data/exercises.ts", import.meta.url), "utf8");
  assert.ok(saved.replaceAll("\r\n", "\n") === build(catalog), "Rode: node frontend/scripts/build-exercises.mjs");
});
