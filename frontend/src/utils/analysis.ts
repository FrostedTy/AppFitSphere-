import type { Run, Data, Exercise, Local } from "./execution";
import type { Plan } from "./plans";
export type Session = {
  run: Omit<Run, "started" | "pausedMs"> & { started: number | null; pausedMs?: number };
  revision: number;
  legacy?: boolean;
  pending?: boolean;
  conflict?: string;
};
export type Range = { from: string; to: string };
export type Filter = { query?: string; exercise?: string; plan?: string; group?: string };
const pad = (x: number) => String(x).padStart(2, "0");
export function day(d: Date) {
  return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
}
export function date(x: string) {
  return new Date(x + "T12:00:00");
}
export function validDay(x: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(x) && day(date(x)) === x;
}
export function shift(x: string, n: number) {
  const d = date(x);
  d.setDate(d.getDate() + n);
  return day(d);
}
export function month(x: string, n: number) {
  const d = date(x),
    i = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(i, last));
  return day(d);
}
export const monday = (x: string) => shift(x, -((date(x).getDay() + 6) % 7));
export function period(to: string, n: number): Range {
  return { to, from: n === 0 ? "" : n < 0 ? shift(month(to, n), 1) : shift(to, 1 - n) };
}
export function previous({ from, to }: Range): Range | null {
  if (!from || !validDay(from) || !validDay(to) || from > to) return null;
  const count = 1 + (Date.parse(to) - Date.parse(from)) / 86400000;
  return { from: shift(from, -count), to: shift(from, -1) };
}
export const delta = (x: number, y: number) => (y > 0 ? ((x - y) * 100) / y : null);
export const stamp = ({ run }: Session) => run.started ?? run.ended!;
export const keyDay = (s: Session) => day(new Date(stamp(s)));
export function combine(remote: Session[], local: Local[]) {
  const map = new Map(remote.map((x) => [x.run.id, x]));
  for (const x of local) {
    const other = map.get(x.run.id);
    if (!other || (!x.conflict && (x.pending.length || x.revision >= other.revision)))
      map.set(x.run.id, {
        run: x.run,
        revision: x.revision,
        conflict: x.conflict,
        pending: !!x.pending.length,
      });
  }
  return [...map.values()].sort((a, b) => stamp(b) - stamp(a) || b.run.id.localeCompare(a.run.id));
}
export const normalize = (x: string) =>
  x
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
export const matches = (item: Exercise, f: Filter) =>
  (!f.exercise || item.exerciseId === f.exercise) && (!f.group || item.group === f.group);
export function filter(rows: Session[], range: Range, f: Filter) {
  const q = normalize(f.query ?? "");
  return rows.filter((s) => {
    const d = keyDay(s),
      r = s.run;
    return (
      d >= range.from &&
      d <= range.to &&
      (!f.plan || r.source?.planId === f.plan) &&
      (!(f.group || f.exercise) || r.items.some((i) => matches(i, f))) &&
      (!q ||
        normalize([r.name, r.source?.name, r.notes, ...r.items.map((x) => x.name)].join(" ")).includes(q))
    );
  });
}
export const work = (s: Session) =>
  !!s.run.ended && !s.conflict && s.run.items.some((i) => i.sets.some((x) => x.done));
export function missing(s: Session) {
  return s.run.items.reduce(
    (n, i) => n + Math.max(i.targets.length, i.sets.length) - i.sets.filter((x) => x.done).length,
    0,
  );
}
export function duration(s: Session) {
  const { started, ended, pausedMs } = s.run;
  return started != null && ended != null && ended >= started ? ended - started - (pausedMs ?? 0) : null;
}
export function external(i: Exercise, d: Data) {
  return (
    i.mode === "Carga e repetições" &&
    !d.bodyweight &&
    d.addedKg == null &&
    d.assistanceKg == null &&
    d.weightKg != null &&
    d.repetitions != null &&
    d.repetitions > 0
  );
}
export function estimate(i: Exercise, d: Data) {
  if (
    !external(i, d) ||
    d.kind !== "work" ||
    !d.weightKg ||
    !d.repetitions ||
    d.repetitions < 2 ||
    d.repetitions > 10 ||
    d.rir !== 0 ||
    (d.rpe != null && d.rpe !== 10)
  )
    return null;
  return (d.weightKg * 36) / (37 - d.repetitions);
}
export type Best = {
  label: string;
  value: number;
  unit: string;
  session: Session;
  name: string;
  exercise: string;
  set?: string;
};
export type Trend = { session: Session; value: number };
export function analyze(rows: Session[], f: Filter = {}) {
  const records = new Map<string, Best>(),
    days = new Set<string>(),
    weeks = new Map<string, number>(),
    months = new Map<string, number>();
  const groups = new Map<
    string,
    {
      direct: number;
      secondary: number;
      weekly: Map<string, { direct: number; secondary: number; days: Set<string> }>;
    }
  >();
  const series = new Map<string, Trend[]>();
  let count = 0,
    sets = 0,
    warmups = 0,
    volume: number | null = null,
    time = 0,
    timed = 0;
  for (const session of [...rows].sort((a, b) => stamp(a) - stamp(b) || a.run.id.localeCompare(b.run.id))) {
    if (!session.run.ended || session.conflict) continue;
    const dayId = keyDay(session),
      week = monday(dayId),
      monthId = dayId.slice(0, 7);
    const byMove = new Map<string, { item: Exercise; sum: number }>(),
      points = new Map<string, number>();
    let active = false;
    for (const item of session.run.items) {
      if (!matches(item, f)) continue;
      function muscle(group: string, secondary: boolean) {
        const g = groups.get(group) ?? { direct: 0, secondary: 0, weekly: new Map() };
        const w = g.weekly.get(week) ?? { direct: 0, secondary: 0, days: new Set<string>() };
        if (secondary) {
          g.secondary++;
          w.secondary++;
        } else {
          g.direct++;
          w.direct++;
          w.days.add(dayId);
        }
        g.weekly.set(week, w);
        groups.set(group, g);
      }
      for (const row of item.sets) {
        if (!row.done) continue;
        active = true;
        sets++;
        const d = row.data;
        if (d.kind === "warmup") {
          warmups++;
          continue;
        }
        if (item.group) muscle(item.group, false);
        for (const m of new Set(item.secondary)) if (m !== item.group) muscle(m, true);
        const ext = external(item, d);
        if (ext) volume = (volume ?? 0) + Math.round(d.weightKg! * 100) * d.repetitions!;
        if (d.kind !== "work" || !item.mode) continue;
        function best(
          label: string,
          value: number | null | undefined,
          unit: string,
          min = false,
          plot = true,
        ) {
          if (value == null || !Number.isFinite(value)) return;
          const key = JSON.stringify([item.exerciseId, item.mode, label]);
          const prev = records.get(key);
          if (!prev || (min ? value < prev.value : value > prev.value))
            records.set(key, {
              label,
              value,
              unit,
              session,
              name: item.name,
              exercise: item.exerciseId,
              set: row.id,
            });
          if (f.exercise && plot) {
            const axis = label + " · " + unit;
            if (!points.has(axis) || (min ? value < points.get(axis)! : value > points.get(axis)!))
              points.set(axis, value);
          }
        }
        if (ext) {
          const v = Math.round(d.weightKg! * 100) * d.repetitions!;
          best("Carga", d.weightKg, "kg");
          best("Repetições a " + d.weightKg + " kg", d.repetitions, "rep", false, false);
          best("Volume da série", v / 100, "kg");
          best("1RM estimado", estimate(item, d), "kg");
          const prior = byMove.get(item.exerciseId);
          byMove.set(item.exerciseId, { item, sum: (prior?.sum ?? 0) + v });
        }
        if (item.mode === "Tempo") best("Duração", d.seconds, "s");
        else if (item.mode === "Distância") best("Distância", d.meters, "m");
        else {
          if (item.mode === "Assistência e repetições") best("Menor assistência", d.assistanceKg, "kg", true);
          if (item.mode === "Carga adicional e repetições") best("Adicional", d.addedKg, "kg");
          if (item.mode === "Peso corporal e repetições") best("Repetições", d.repetitions, "rep");
          if (f.exercise && d.repetitions != null)
            points.set("Repetições · rep", Math.max(points.get("Repetições · rep") ?? 0, d.repetitions));
        }
      }
    }
    if (!active) continue;
    count++;
    days.add(dayId);
    weeks.set(week, (weeks.get(week) ?? 0) + 1);
    months.set(monthId, (months.get(monthId) ?? 0) + 1);
    const dt = duration(session);
    if (dt != null) {
      time += dt;
      timed++;
    }
    for (const [exercise, { item, sum }] of byMove) {
      const label = "Volume na sessão",
        key = JSON.stringify([exercise, item.mode, label]),
        value = sum / 100;
      if (!records.has(key) || records.get(key)!.value < value)
        records.set(key, { exercise, label, session, value, unit: "kg", name: item.name });
      if (f.exercise) points.set(label + " · kg", value);
    }
    for (const [k, value] of points) {
      const a = series.get(k) ?? [];
      a.push({ session, value });
      series.set(k, a);
    }
  }
  let streak = 0,
    last = "";
  for (const week of weeks.keys()) {
    streak = last && shift(last, 7) === week ? streak + 1 : 1;
    last = week;
  }
  return {
    count,
    sets,
    warmups,
    days: days.size,
    volume: volume == null ? null : volume / 100,
    time,
    timed,
    records: [...records.values()],
    groups,
    weeks,
    months,
    series,
    streak,
  };
}
export function calendar(
  anchor: string,
  weekly: boolean,
  rows: Session[],
  plan?: Plan,
  today = day(new Date()),
) {
  const start = weekly ? monday(anchor) : monday(anchor.slice(0, 7) + "-01");
  const buckets = new Map<string, Session[]>();
  for (const r of rows) {
    const k = keyDay(r);
    const list = buckets.get(k) ?? [];
    list.push(r);
    buckets.set(k, list);
  }
  return Array.from({ length: weekly ? 7 : 42 }, (_, i) => {
    const key = shift(start, i),
      sessions = buckets.get(key) ?? [],
      target = plan?.workouts.find((x) => x.weekdays.includes((i % 7) + 1));
    return {
      key,
      sessions,
      target,
      rest: !!plan && !target && !plan.available.includes((i % 7) + 1),
      matched: !!target && sessions.some((x) => work(x) && x.run.source?.templateId === target.id),
      due: !!target && key <= today,
      done: sessions.filter(work).length,
      partial: sessions.some((x) => !x.run.ended || !work(x) || missing(x) > 0),
      pending: sessions.some((x) => x.pending),
    };
  });
}
