import test from "node:test";
import assert from "node:assert/strict";
import { catalog } from "../src/catalog/data.js";
import { advise, defaultStep, limits } from "../src/catalog/progression.js";

const now = Date.UTC(2027, 0, 1),
  day = 86400000;
const weight = "Carga e repetições",
  added = "Carga adicional e repetições",
  help = "Assistência e repetições",
  body = "Peso corporal e repetições";
const fields = { [weight]: "weightKg", [added]: "addedKg", [help]: "assistanceKg" };
const plan = (target, n = 3) => Array.from({ length: n }, () => ({ kind: "work", ...target }));
// done("12 12 12", { weightKg: 40 }, 3): one finished workout, three days ago.
const done = (reps, data = {}, ago = 2) => ({
  at: new Date(now - ago * day),
  repeated: false,
  sets: reps.split(" ").map((r) => ({ repetitions: Number(r), ...data })),
});
const held = (seconds, ago = 2) => ({ ...done("1", {}, ago), sets: seconds.split(" ").map((s) => ({ seconds: +s })) });
const range = { repetitions: 8, maxReps: 12 };
const ask = (sets, sessions, extra = {}) =>
  advise({ tracking: weight, equipment: ["Barra reta", "Banco reto"], sets, sessions, now, ...extra });
const barbell = (kg, sessions, extra) => ask(plan({ ...range, weightKg: kg }), sessions, extra);
const at = (kg, reps, ago) => done(reps, { weightKg: kg }, ago);
const sets = (r) => r.options.map((o) => o.set);

test("weight: up only after two workouts at the top, same load and every set", () => {
  const r = barbell(40, [at(40, "12 12 12", 2), at(40, "12 12 13", 5)]);
  assert.equal(r.action, "up");
  assert.deepEqual(sets(r), [{ weightKg: 42.5 }]);
  assert.match(r.text, /dois treinos seguidos\. Tente 42,5 kg, voltando a mirar 8 repetições/);
  for (const [sessions, reason] of [
    [[at(40, "12 12 12")], "repeat"],
    [[at(40, "12 12 12"), at(37.5, "12 12 12", 5)], "repeat"],
    [[at(40, "12 12 12"), at(40, "12 12 11", 5)], "repeat"],
    [[at(40, "12 12 12"), at(40, "12 12", 5)], "repeat"],
    [[at(40, "12 12 11"), at(40, "12 12 12", 5)], "in_range"],
    [[at(40, "12 12"), at(40, "12 12 12", 5)], "in_range"],
    // A long pause between the two workouts breaks the sequence.
    [[at(40, "12 12 12", 2), at(40, "12 12 12", 24)], "repeat"],
  ]) {
    const x = barbell(40, sessions);
    assert.deepEqual([x.action, x.reason, x.options], ["keep", reason, []]);
  }
  assert.equal(barbell(40, [at(40, "12 12 12", 2), at(40, "12 12 12", 23)]).action, "up");
});
test("weight: the plan is not pushed again after it was raised or eased", () => {
  const top = [at(40, "12 12 12"), at(40, "12 12 12", 5)];
  for (const kg of [42.5, 50]) assert.equal(barbell(kg, top).reason, "already");
  const bad = [at(40, "6 6 6"), at(40, "7 6 5", 5)];
  assert.equal(barbell(37.5, bad).reason, "already");
  assert.equal(barbell(40, bad).reason, "below");
});
test("weight: a plan far above what was used is reached one step at a time", () => {
  // Back from a pause with half of the load: "follow the plan" would be a jump.
  const half = [at(50, "10 9 9"), at(50, "12 12 12", 5)];
  const r = barbell(100, half);
  assert.deepEqual([r.action, r.reason, sets(r)], ["save", "ahead", [{ weightKg: 50 }]]);
  assert.match(r.text, /Você usou 50 kg\. A ficha pede 100 kg, bem mais difícil/);
  const twice = [at(50, "12 12 12"), at(50, "12 12 12", 5)];
  assert.deepEqual([barbell(100, twice).action, sets(barbell(100, twice))], ["up", [{ weightKg: 52.5 }]]);
  assert.equal(barbell(100, [twice[0]]).reason, "ahead");
  assert.equal(barbell(100, [done("12 12 12", { weightKg: 50, rir: 0 })]).reason, "ahead");
  assert.equal(barbell(100, twice, { equipment: ["Elástico"] }).reason, "ahead");
  assert.equal(barbell(20, [at(10, "12 12 12"), at(10, "12 12 12", 5)], { equipment: ["Halteres"] }).reason, "ahead");
  // Exactly 25% above is not far.
  assert.equal(barbell(62.5, half).reason, "in_range");
  assert.equal(barbell(63, half).reason, "ahead");
  const helped = { tracking: help, equipment: ["Máquina"], sets: plan({ ...range, assistanceKg: 30 }), now };
  const a = advise({ ...helped, sessions: [done("9 9 9", { assistanceKg: 45 })] });
  assert.deepEqual([a.reason, sets(a)], ["ahead", [{ assistanceKg: 45 }]]);
});
test("weight: a first load that was too heavy is offered lighter", () => {
  const first = (reps, kg = 140, ago) => barbell(null, [at(kg, reps, ago)]);
  const r = first("5 4 4");
  assert.deepEqual([r.action, r.reason, r.options], ["save", "first_heavy", [{ kind: "lower", set: { weightKg: 112.5 } }]]);
  assert.match(r.text, /Você usou 140 kg, e a maioria das séries ficou abaixo de 8 repetições\. Comece mais leve/);
  assert.deepEqual(sets(first("7 7 6", 100)), [{ weightKg: 90 }]);
  assert.deepEqual(sets(first("5 5 4", 100)), [{ weightKg: 90 }]);
  // One set below is normal. Only the sets that were done count.
  assert.equal(first("10 8 7").reason, "first_load");
  assert.equal(first("8 7").reason, "first_load");
  assert.equal(first("3").reason, "first_heavy");
  // A short pause does not bring the heavy load back.
  assert.equal(first("5 4 4", 140, 30).reason, "first_heavy");
  // Without a target of repetitions there is nothing to compare.
  assert.equal(ask(plan({}), [at(140, "5 4 4")]).reason, "first_load");
  const none = advise({ tracking: added, equipment: ["Anilhas"], sets: plan(range), sessions: [done("3 3 3", { addedKg: 0 })], now });
  assert.deepEqual([none.action, none.reason], ["keep", "first_heavy"]);
  const helped = advise({ tracking: help, equipment: ["Máquina"], sets: plan(range), sessions: [done("6 6 6", { assistanceKg: 40 })], now });
  assert.deepEqual(sets(helped), [{ assistanceKg: 45 }]);
});
test("weight: first load is saved as used, never guessed", () => {
  const r = barbell(null, [at(32.5, "10 9 8")]);
  assert.deepEqual([r.action, sets(r)], ["save", [{ weightKg: 32.5 }]]);
  assert.equal(barbell(null, [at(0, "10 9 8")]).reason, "no_load");
  assert.equal(barbell(null, []).reason, "no_history");
});
test("weight: trained above the plan, the load used is offered", () => {
  const r = barbell(40, [at(42.5, "9 8 8"), at(40, "12 12 12", 5)]);
  assert.deepEqual([r.action, r.reason, sets(r)], ["save", "behind", [{ weightKg: 42.5 }]]);
  assert.match(r.text, /Você usou 42,5 kg e completou as séries\. A ficha ainda pede 40 kg/);
  assert.equal(barbell(40, [at(42.5, "12 12 12")]).reason, "behind");
  // Missed repetitions or sets and a maximum effort do not count, and two good workouts still go up.
  for (const reps of ["9 8 7", "9 8"]) assert.equal(barbell(40, [at(42.5, reps)]).reason, "in_range");
  assert.equal(barbell(40, [done("12 12 12", { weightKg: 42.5, rir: 0 })]).reason, "max_effort");
  assert.deepEqual(sets(barbell(40, [at(42.5, "12 12 12"), at(42.5, "12 12 12", 5)])), [{ weightKg: 45 }]);
  const less = { tracking: help, equipment: ["Máquina"], sets: plan({ ...range, assistanceKg: 30 }), now };
  assert.deepEqual(sets(advise({ ...less, sessions: [done("9 9 9", { assistanceKg: 25 })] })), [{ assistanceKg: 25 }]);
  assert.equal(advise({ ...less, sessions: [done("9 9 9", { assistanceKg: 35 })] }).reason, "in_range");
});
test("weight: more than half of the sets below the minimum, twice", () => {
  const r = barbell(40, [at(40, "9 7 6"), at(40, "7 7 8", 5)]);
  assert.deepEqual([r.action, sets(r)], ["choose", [{ weightKg: 40 }, { weightKg: 37.5 }]]);
  assert.equal(barbell(40, [at(40, "9 8 6"), at(40, "7 7 7", 5)]).reason, "in_range");
  assert.equal(barbell(40, [at(40, "7 7 7")]).reason, "in_range");
  // Exactly half is not more than half.
  const four = plan({ ...range, weightKg: 40 }, 4);
  assert.equal(ask(four, [at(40, "8 8 7 7"), at(40, "7 7 7 7", 5)]).reason, "in_range");
  assert.equal(ask(four, [at(40, "8 7 7 7"), at(40, "7 7 7 7", 5)]).reason, "below");
});
test("weight: maximum effort holds the increase only", () => {
  const top = at(40, "12 12 12", 5);
  for (const effort of [{ rir: 0 }, { rpe: 10 }])
    assert.equal(barbell(40, [done("12 12 12", { weightKg: 40, ...effort }), top]).reason, "max_effort");
  for (const effort of [{ rir: 1 }, { rpe: 9.5 }])
    assert.equal(barbell(40, [done("12 12 12", { weightKg: 40, ...effort }), top]).action, "up");
});
test("pause: 21 days still counts, more than that never increases", () => {
  const top = (ago) => [at(40, "12 12 12", ago), at(40, "12 12 12", ago + 3)];
  assert.equal(barbell(40, top(21)).action, "up");
  const r = barbell(40, top(22));
  assert.deepEqual([r.action, r.reason, sets(r)], ["choose", "pause", [{ weightKg: 40 }, { weightKg: 35 }]]);
  assert.deepEqual(sets(barbell(100, [at(100, "8 8 8", 30)])), [{ weightKg: 100 }, { weightKg: 90 }]);
  assert.deepEqual(sets(barbell(null, [at(100, "8 8 8", 30)]))[1], { weightKg: 90 });
  assert.deepEqual(barbell(90, [at(100, "8 8 8", 30)]).options, []);
  const r2 = advise({ tracking: body, sets: plan(range), sessions: [done("12 12 12", {}, 30)], now });
  assert.deepEqual([r2.reason, r2.options], ["pause", []]);
});
test("long pause: the last load is not offered, and the longer the lighter", () => {
  const go = (ago, planned = 100) => barbell(planned, [at(100, "12 12 12", ago), at(100, "12 12 12", ago + 3)]);
  assert.deepEqual([go(56).reason, sets(go(56))], ["pause", [{ weightKg: 100 }, { weightKg: 90 }]]);
  assert.deepEqual([go(57).reason, sets(go(57))], ["long_pause", [{ weightKg: 75 }]]);
  assert.match(go(57).text, /mais de 8 semanas .*Recomece mais leve/);
  assert.deepEqual(sets(go(182)), [{ weightKg: 75 }]);
  for (const ago of [183, 365, 2000]) assert.deepEqual(sets(go(ago)), [{ weightKg: 50 }]);
  assert.match(go(365).text, /mais de 6 meses/);
  assert.deepEqual(sets(go(365, null)), [{ weightKg: 50 }]);
  // A plan only a little lighter is still too much; one already much lighter is kept.
  assert.deepEqual(sets(go(365, 90)), [{ weightKg: 50 }]);
  assert.deepEqual([go(365, 55).options, go(365, 40).options, go(57, 80).options], [[], [], []]);
  const help40 = (planned, kg = 40) =>
    advise({ tracking: help, equipment: ["Máquina"], sets: plan({ ...range, assistanceKg: planned }), sessions: [done("9 9 9", { assistanceKg: kg }, 365)], now });
  assert.deepEqual(sets(help40(40)), [{ assistanceKg: 60 }]);
  assert.deepEqual([help40(60).action, help40(0, 0).action], ["keep", "keep"]);
  const free = advise({ tracking: body, sets: plan(range), sessions: [done("12 12 12", {}, 365)], now });
  assert.deepEqual([free.reason, free.options], ["long_pause", []]);
  assert.match(free.text, /Comece abaixo da meta/);
});
test("step: dumbbells use 2 kg and a big step asks for repetitions first", () => {
  const equipment = ["Halteres", "Banco reto"];
  const go = (kg, reps) => barbell(kg, [at(kg, reps), at(kg, reps, 5)], { equipment });
  assert.deepEqual(sets(go(22, "12 12 12")), [{ weightKg: 24 }]);
  assert.deepEqual(sets(go(20, "12 12 12")), [{ weightKg: 22 }]);
  const wait = go(10, "12 13 12");
  assert.deepEqual([wait.reason, wait.goal, wait.options], ["reps_first", { repetitions: 14 }, []]);
  assert.match(wait.text, /12 kg, é grande\. Antes, tente 14 repetições com 10 kg/);
  assert.deepEqual(sets(go(10, "14 14 14")), [{ weightKg: 12 }]);
  // The step the person corrects replaces the usual one.
  const r = barbell(40, [at(40, "12 12 12"), at(40, "12 12 12", 5)], { step: 1 });
  assert.deepEqual(sets(r), [{ weightKg: 41 }]);
});
test("step: no usual step for bands and kettlebells, so none is invented", () => {
  for (const x of ["Elástico", "Kettlebell", "Bola medicinal"]) {
    const r = barbell(12, [at(12, "12 12 12"), at(12, "12 12 12", 5)], { equipment: [x] });
    assert.deepEqual([r.action, r.reason, r.options], ["keep", "no_step", []]);
  }
  for (const e of catalog.filter((x) => x.tracking === weight)) {
    const expected = e.equipment.includes("Halteres") ? 2 : 2.5;
    const loose = ["Elástico", "Kettlebell", "Bola medicinal"].some((x) => e.equipment[0] === x);
    assert.equal(defaultStep(e.equipment), loose ? null : expected, e.name);
  }
});
test("added load goes up like weight and assistance goes down", () => {
  const go = (tracking, kg, reps, planned = kg) => {
    const data = { [fields[tracking]]: kg };
    return advise({
      tracking,
      equipment: ["Anilhas"],
      sets: plan({ ...range, [fields[tracking]]: planned }),
      sessions: [done(reps, data), done(reps, data, 5)],
      now,
    });
  };
  assert.deepEqual(sets(go(added, 30, "12 12 12")), [{ addedKg: 32.5 }]);
  assert.equal(go(added, 0, "12 12 12").reason, "reps_first");
  assert.deepEqual(sets(go(added, 0, "14 14 14")), [{ addedKg: 2.5 }]);
  assert.deepEqual(sets(go(help, 30, "12 12 12")), [{ assistanceKg: 27.5 }]);
  assert.deepEqual(sets(go(help, 1, "14 14 14")), [{ assistanceKg: 0 }]);
  assert.equal(go(help, 0, "12 12 12").reason, "no_help");
  assert.equal(go(help, 30, "12 12 12", 27.5).reason, "already");
  // Lighter means more help.
  assert.deepEqual(sets(go(help, 40, "6 6 6")), [{ assistanceKg: 40 }, { assistanceKg: 42.5 }]);
  assert.equal(go(help, 40, "6 6 6", 45).reason, "already");
});
test("body weight: two repetitions at a time, up to 20", () => {
  const go = (target, reps) =>
    advise({ tracking: body, sets: plan(target), sessions: [done(reps), done(reps, {}, 5)], now });
  assert.deepEqual(sets(go(range, "12 12 12")), [{ repetitions: 10, maxReps: 14 }]);
  assert.deepEqual(sets(go({ repetitions: 15, maxReps: 19 }, "19 19 19")), [{ repetitions: 16, maxReps: 20 }]);
  assert.deepEqual(sets(go({ repetitions: 10 }, "10 10 10")), [{ repetitions: 12 }]);
  assert.equal(go({ repetitions: 15, maxReps: 20 }, "20 20 20").reason, "ceiling");
  assert.deepEqual(go(range, "5 5 5").options, []);
  const loaded = [done("12 12 12", { addedKg: 5 })];
  assert.equal(advise({ tracking: body, sets: plan(range), sessions: loaded, now }).reason, "extra_load");
});
test("time: five seconds at a time, up to 60", () => {
  const go = (seconds, text) =>
    advise({ tracking: "Tempo", sets: plan({ seconds }), sessions: [held(text), held(text, 5)], now });
  assert.deepEqual(sets(go(30, "30 31 30")), [{ seconds: 35 }]);
  assert.deepEqual(sets(go(58, "58 58 58")), [{ seconds: 60 }]);
  assert.equal(go(60, "60 60 60").reason, "ceiling");
  assert.equal(go(30, "30 30 29").reason, "in_range");
});
test("nothing is suggested when workouts cannot be compared", () => {
  const top = [at(40, "12 12 12"), at(40, "12 12 12", 5)];
  const reason = (sets, sessions = top, extra) => {
    const r = ask(sets, sessions, extra);
    assert.deepEqual([r.action, r.options], ["none", []]);
    assert.ok(r.text);
    return r.reason;
  };
  const work = plan({ ...range, weightKg: 40 });
  assert.equal(reason(work, top, { tracking: "Distância" }), "unsupported");
  assert.equal(reason(work, top, { tracking: null }), "unsupported");
  assert.equal(reason(work, top, { archived: true }), "archived");
  assert.equal(reason(work, top, { repeated: true }), "repeated");
  assert.equal(reason(work, [{ ...top[0], repeated: true }, top[1]]), "repeated");
  assert.equal(reason([], top), "no_target");
  assert.equal(reason(plan({ weightKg: 40 }), top), "no_target");
  assert.equal(reason([{ ...work[0], kind: "warmup" }], top), "no_target");
  assert.equal(reason([...work, { ...work[0], maxReps: 15 }]), "mixed_target");
  assert.equal(reason([...work, { ...work[0], weightKg: 35 }]), "mixed_load");
  assert.equal(reason([...work, { ...work[0], weightKg: null }]), "mixed_load");
  const mixed = done("12 12 12", { weightKg: 40 });
  mixed.sets[2].weightKg = 35;
  assert.equal(reason(work, [mixed, top[1]]), "mixed_load");
  // An unusable older workout only means there is a single one to rely on.
  assert.equal(ask(work, [top[0], { ...mixed, at: top[1].at }]).reason, "repeat");
  // Warm-up targets do not get in the way.
  assert.equal(ask([{ kind: "warmup", repetitions: 20, weightKg: 10 }, ...work], top).action, "up");
});
test("30,000 random histories: one step at most, never negative, same answer and inputs untouched", () => {
  let seed = 7;
  const pick = (xs) => xs[(seed = (seed * 48271) % 2147483647) % xs.length];
  const count = {};
  for (let i = 0; i < 30000; i++) {
    const tracking = pick([weight, weight, added, help, body, "Tempo"]);
    const field = fields[tracking];
    const equipment = pick([["Halteres"], ["Polia"], ["Elástico"]]);
    const loads = [0, 0.5, 1, 2.27, 5, 10, 19.9, 20, 40, 77.5, 300, 1999];
    const base = pick(loads);
    const low = pick([1, 8, 15, 20]);
    const target = tracking === "Tempo" ? { seconds: low } : { repetitions: low, maxReps: pick([null, low + 4]) };
    const top = target.maxReps ?? low;
    // Plain chance rarely gives two good workouts in a row, so each history leans to one side.
    const reps = pick([[top, top + 2], [top + 2], [low - 1, low], [low - 1, top, top + 2]]);
    const session = (ago) => ({
      at: new Date(now - ago * day),
      repeated: pick(Array(20).keys().toArray()) === 0,
      sets: Array.from({ length: pick([2, 3, 3, 3, 4]) }, () => ({
        [tracking === "Tempo" ? "seconds" : "repetitions"]: pick(reps),
        ...(field && { [field]: pick(Array(40).keys().toArray()) ? base : pick(loads) }),
        rir: pick([null, 1, 2, 3, null, 2, 1, 3, null, 2, 1, 0]),
      })),
    });
    const gap = pick([1, 3, 7, 21, 22, 90, 365]);
    const input = {
      tracking,
      equipment,
      sets: plan({ ...target, ...(field && { [field]: pick([base, base, null, pick(loads)]) }) }),
      sessions: [session(gap), session(gap + pick([2, 7, 30]))].slice(0, pick([0, 1, 2, 2, 2, 2])),
      now,
    };
    const copy = structuredClone(input);
    const r = advise(input);
    assert.deepEqual(input, copy);
    assert.deepEqual(advise(copy), r);
    const where = JSON.stringify([input, r]);
    count[r.action] = (count[r.action] ?? 0) + 1;
    assert.ok(r.text && !/null|undefined|NaN|\d\.\d/.test(r.text), where);
    assert.equal(!r.options.length, ["none", "keep"].includes(r.action), where);
    const [last, before] = input.sessions;
    if (r.action === "up") {
      assert.ok(before && gap <= limits.pauseDays && last.at - before.at <= limits.pauseDays * day, where);
      assert.ok(!last.sets.some((s) => s.rir === 0), where);
      for (const s of [last, before]) {
        assert.ok(s.sets.length >= 3 && !s.repeated, where);
        for (const x of s.sets) assert.ok((x.seconds ?? x.repetitions) >= top, where);
      }
    }
    for (const { kind, set } of r.options)
      for (const [k, v] of Object.entries(set)) {
        assert.ok(Number.isFinite(v) && v >= 0 && v <= 2000, where);
        if (!field) assert.ok(v <= (k === "seconds" ? 60 : 20), where);
        if (!field) continue;
        assert.equal(k, field, where);
        const used = last.sets[0][field];
        const harder = (field === "assistanceKg" ? -1 : 1) * (v - used);
        if (kind === "up") assert.ok(harder > 0 && harder <= defaultStep(equipment) + 1e-9, where);
        else if (kind === "lower") assert.ok(harder < 0 && -harder <= used * (gap > 182 ? 0.55 : gap > 56 ? 0.3 : 0.25) + 1e-9, where);
        else assert.equal(v, used, where);
        if (gap > 56) assert.equal(kind, "lower", where);
      }
  }
  for (const action of ["up", "keep", "save", "choose", "none"]) assert.ok(count[action] > 200, JSON.stringify(count));
});
