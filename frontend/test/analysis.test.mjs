import test from "node:test";
import assert from "node:assert/strict";
import {
  analyze,
  estimate,
  calendar,
  combine,
  filter,
  period,
  previous,
  keyDay,
  missing,
  delta,
  monday,
  month,
  validDay,
} from "../src/utils/analysis.ts";
const move = (
  id = "a",
  mode = "Carga e repetições",
  sets = [
    { weightKg: 80, repetitions: 10, rir: 0 },
    { weightKg: 60, repetitions: 5 },
    { weightKg: 120, repetitions: 1, kind: "warmup" },
    { weightKg: 150, repetitions: 1, done: false },
  ],
) => ({
  exerciseId: id,
  name: "Rosca unilateral",
  group: "Braço",
  secondary: ["Costas", "Costas"],
  mode,
  targets: [],
  sets: sets.map((v, i) => ({ done: v.done ?? true, id: String(i), data: { kind: "work", ...v } })),
});
const session = (id = "1", items = [move()], date = "2025-01-01") => ({
  revision: 1,
  run: {
    id,
    name: "Força",
    source: { planId: "p", templateId: "t" },
    started: +new Date(date + "T10:00:00"),
    ended: +new Date(date + "T11:00:00"),
    pausedMs: 10000,
    items,
  },
});
const val = (a, k) => a.records.find((x) => x.label === k)?.value;
test("external unilateral recorded once, incomplete and warmup excluded, secondary participation", () => {
  const s = session(),
    open = session("0");
  open.run.ended = null;
  const x = analyze([s, open]);
  assert.equal(x.volume, 1100);
  assert.equal(x.sets, 3);
  assert.equal(x.warmups, 1);
  assert.equal(x.time, 3590000);
  assert.equal(missing(s), 1);
  assert.equal(x.groups.get("Braço").direct, 2);
  assert.equal(x.groups.get("Costas").secondary, 2);
  assert.equal(x.groups.get("Costas").direct, 0);
  assert.equal(val(x, "Volume na sessão"), 1100);
  assert.equal(val(x, "Volume da série"), 800);
  assert.equal(val(x, "Carga"), 80);
});
test("Brzycki only compatible work with zero reserve and 2 to 10 repetitions", () => {
  const m = move(),
    d = m.sets[0].data;
  assert.equal(estimate(m, d), (80 * 36) / 27);
  for (const patch of [
    { repetitions: 1 },
    { repetitions: 11 },
    { rir: 1 },
    { rir: null },
    { rpe: 8 },
    { bodyweight: true },
    { kind: "warmup" },
    { addedKg: 4 },
  ])
    assert.equal(estimate(m, { ...d, ...patch }), null);
  assert.equal(estimate(move("b", "Assistência e repetições"), d), null);
});
test("distinct exercises, assisted, added load, duration and distance stay separate", () => {
  const x = analyze([
    session("1", [
      move("b", "Assistência e repetições", [
        { assistanceKg: 25, repetitions: 8 },
        { assistanceKg: 15, repetitions: 6 },
      ]),
      move("c", "Carga adicional e repetições", [{ addedKg: 10, repetitions: 4 }]),
      move("d", "Tempo", [{ seconds: 47 }]),
      move("e", "Distância", [{ meters: 100 }]),
    ]),
  ]);
  assert.equal(x.volume, null);
  assert.equal(val(x, "Menor assistência"), 15);
  assert.equal(val(x, "Adicional"), 10);
  assert.equal(val(x, "Duração"), 47);
  assert.equal(val(x, "Distância"), 100);
});
test("records by load, progression, ties, duplicate slots and substitutions", () => {
  const one = session(),
    two = session(
      "2",
      [
        move("a", undefined, [
          { weightKg: 80, repetitions: 12 },
          { weightKg: 85, repetitions: 5 },
        ]),
        move("a"),
        move("b", undefined, [{ weightKg: 205, repetitions: 1 }]),
      ],
      "2025-01-08",
    );
  const a = analyze([two, one], { exercise: "a" });
  assert.equal(val(a, "Repetições a 80 kg"), 12);
  assert.equal(val(a, "Volume na sessão"), 2485);
  assert.deepEqual(
    a.series.get("Carga · kg").map((x) => x.value),
    [80, 85],
  );
  assert.equal(a.streak, 2);
  assert.equal(a.days, 2);
  assert.equal(a.months.get("2025-01"), 2);
  assert.equal(a.records.find((x) => x.label === "Carga").session.run.id, "2");
});
test("time zone, leap year, year boundary, equal comparison, no zero denominator", () => {
  const old = process.env.TZ;
  try {
    process.env.TZ = "America/Sao_Paulo";
    const s = session();
    s.run.started = Date.parse("2025-01-01T01:00Z");
    assert.equal(keyDay(s), "2024-12-31");
    process.env.TZ = "Asia/Tokyo";
    assert.equal(keyDay(s), "2025-01-01");
  } finally {
    if (old) process.env.TZ = old;
    else delete process.env.TZ;
  }
  assert.equal(monday("2025-01-01"), "2024-12-30");
  assert.equal(month("2024-03-31", -1), "2024-02-29");
  assert.equal(validDay("2025-02-29"), false);
  assert.deepEqual(previous(period("2025-01-07", 7)), { from: "2024-12-25", to: "2024-12-31" });
  assert.equal(delta(3, 0), null);
});
test("calendar identifies schedule, pending, partial, active days and rest", () => {
  const list = calendar("2025-01-01", true, [{ ...session(), pending: true }, session("2")], {
    available: [3],
    workouts: [{ weekdays: [3], id: "t" }],
  });
  assert.ok(list[0].rest && list[2].partial && list[2].pending && list[2].matched);
  assert.equal(list[2].done, 2);
  assert.equal(analyze(list[2].sessions).days, 1);
  assert.equal(calendar("2025-02-01", false, []).length, 42);
});
test("dedup, filters, conflict, empty analysis", () => {
  const s = session(),
    all = combine([s], [{ ...s, pending: [{}] }]);
  assert.equal(all.length, 1);
  assert.equal(all[0].pending, true);
  assert.equal(
    filter(all, period("2025-01-07", 7), { query: "forca", plan: "p", group: "Braço", exercise: "a" }).length,
    1,
  );
  assert.equal(filter(all, period("2025-01-08", 7), {}).length, 0);
  assert.equal(analyze([{ ...s, conflict: "duplicate" }]).count, 0);
  assert.equal(analyze([]).volume, null);
});
test("synthetic multi-year analysis: 1500 sessions, 24000 rows, chart points", () => {
  const data = Array.from({ length: 1500 }, (_, i) =>
    session(
      String(i),
      [move(), move("b"), move("c"), move("d")],
      new Date(Date.UTC(2021, 0, i + 1)).toISOString().slice(0, 10),
    ),
  );
  const mem = process.memoryUsage().heapUsed,
    t = performance.now(),
    all = analyze(data),
    u = performance.now(),
    single = analyze(data, { exercise: "a" }),
    v = performance.now();
  const recent = filter(data, period("2024-12-31", 90), { exercise: "a" });
  console.log(
    "Analysis ms total/exercise/filter heap delta",
    u - t,
    v - u,
    performance.now() - v,
    process.memoryUsage().heapUsed - mem,
  );
  assert.equal(all.volume, 6600000);
  assert.equal(single.series.get("Carga · kg").length, 1500);
  assert.equal(recent.length, 90);
});
