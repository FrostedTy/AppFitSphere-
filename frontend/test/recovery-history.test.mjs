import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { average, closest, groupDays, historyDays, isFew } from "../src/utils/recovery-history.ts";

const now = new Date("2026-06-10T21:00");
const none = { energy: null, fatigue: null, stress: null, recovery: null };
function night(slept, woke, extra = {}) {
  const offset = (x) => -new Date(x).getTimezoneOffset();
  return {
    id: randomUUID(), source: "MANUAL", sleptAt: new Date(slept).toISOString(), wokeAt: new Date(woke).toISOString(),
    sleptOffset: offset(slept), wokeOffset: offset(woke), awakeMinutes: null, quality: null, ...extra,
  };
}
const session = (at, { ended = true, done = true, conflict } = {}) => ({
  revision: 1,
  conflict,
  run: {
    id: randomUUID(), name: "Treino " + at.slice(8, 10), started: +new Date(at), ended: ended ? +new Date(at) + 1 : null,
    items: [{ targets: [], sets: [{ done }] }],
  },
});
const on = (days, day) => days.find((x) => x.day === day);

test("sleep, check-in and finished workouts meet on the same local day", () => {
  const days = historyDays(
    {
      sleep: [night("2026-06-08T23:00", "2026-06-09T07:00"), night("2026-06-09T14:00", "2026-06-09T14:30")],
      checkIns: [{ id: "x", day: "2026-06-09", ...none, energy: 4 }, { id: "y", day: "2026-01-01", ...none, energy: 1 }],
      sessions: [
        session("2026-06-09T23:50"), session("2026-06-09T08:00"), session("2026-06-10T08:00", { ended: false }),
        session("2026-06-10T08:00", { done: false }), session("2026-06-10T08:00", { conflict: "x" }),
      ],
    },
    7,
    now,
  );
  assert.deepEqual([days.length, days[0].day, days[6].day], [7, "2026-06-04", "2026-06-10"]);
  const day = on(days, "2026-06-09");
  assert.deepEqual([day.sleep, day.energy, day.fatigue, day.workouts.length], [510, 4, null, 2]);
  assert.deepEqual(on(days, "2026-06-10"), { day: "2026-06-10", workouts: [], sleep: null, doubtful: false, ...none });
});
test("missing days never count as zero, and an average says how many days it used", () => {
  const days = historyDays(
    {
      sleep: [night("2026-06-08T23:00", "2026-06-09T07:00"), night("2026-06-09T23:00", "2026-06-10T05:00")],
      checkIns: [{ id: "x", day: "2026-06-09", ...none, stress: 1 }],
      sessions: [],
    },
    30,
    now,
  );
  assert.deepEqual(average(days, "sleep"), { count: 2, value: 420 });
  assert.deepEqual(average(days, "stress"), { count: 1, value: 1 });
  assert.deepEqual(average(days, "energy"), { count: 0, value: null });
});
test("overlapping nights stay out of the average until the person chooses", () => {
  const days = historyDays(
    { sleep: [night("2026-06-09T23:00", "2026-06-10T07:00"), night("2026-06-09T22:00", "2026-06-10T06:00")], checkIns: [], sessions: [] },
    7,
    now,
  );
  assert.deepEqual([on(days, "2026-06-10").sleep, on(days, "2026-06-10").doubtful], [null, true]);
  assert.equal(average(days, "sleep").count, 0);
});
test("a night recorded in another time zone stays on the day it belongs to", () => {
  const row = { ...night("2026-06-08T23:00", "2026-06-09T07:00"), sleptAt: "2026-06-08T14:00:00.000Z", wokeAt: "2026-06-08T22:00:00.000Z", sleptOffset: 540, wokeOffset: 540 };
  assert.equal(on(historyDays({ sleep: [row], checkIns: [], sessions: [] }, 7, now), "2026-06-09").sleep, 480);
});
test("90 days become weeks from Monday without losing or repeating a day", () => {
  const days = historyDays({ sleep: [], checkIns: [], sessions: [] }, 90, now),
    weeks = groupDays(days);
  assert.deepEqual(weeks.flat(), days);
  assert.ok(weeks.length <= 14 && weeks.every((x) => x.length <= 7));
  for (const week of weeks.slice(1)) assert.equal(new Date(week[0].day + "T12:00").getDay(), 1);
  assert.equal(groupDays(days.slice(-30)).length, 30);
});
test("few records are pointed out and answers are averaged in words", () => {
  assert.deepEqual([isFew(3, 7), isFew(4, 7), isFew(7, 30), isFew(8, 30), isFew(22, 90), isFew(23, 90)], [true, false, true, false, true, false]);
  assert.deepEqual([closest("energy", 1), closest("energy", 3.6), closest("recovery", 5)], ["muito baixa", "alta", "totalmente"]);
});
