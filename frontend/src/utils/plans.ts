export const days = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
export const kinds = { work: "Trabalho", warmup: "Aquecimento", drop: "Drop set", other: "Outra" };
export const fields = {
  repetitions: ["Repetições", 1, 1000],
  maxReps: ["Até (opcional)", 1, 1000],
  weightKg: ["Carga (kg)", 0, 2000],
  addedKg: ["Adicional (kg)", 0, 2000],
  assistanceKg: ["Assistência (kg)", 0, 2000],
  seconds: ["Execução (s)", 1, 86400],
  meters: ["Distância (m)", 0.001, 1000000],
  restSeconds: ["Descanso (s)", 0, 86400],
  rir: ["RIR", 0, 10],
  rpe: ["RPE", 1, 10],
} as const;
export type Metric = keyof typeof fields;
export type Target = { kind: keyof typeof kinds; bodyweight?: boolean; notes?: string } & Partial<
  Record<Metric, string>
>;
export type Move = {
  id: string;
  name: string;
  muscleGroup: string | null;
  tracking?: string | null;
  secondary: string[];
  equipment: string[];
  archivedAt?: string | null;
};
export type Item = { exercise: Move; notes: string; sets: Target[] };
export type Block = { id?: string; name: string; notes: string; weekdays: number[]; exercises: Item[] };
export type Plan = {
  id?: string;
  version?: number;
  active?: boolean;
  archivedAt?: string | null;
  name: string;
  description: string;
  goal: string;
  notes: string;
  split: string;
  available: number[];
  workouts: Block[];
};
export type Entry = {
  exerciseId: string;
  name: string;
  kind: "reject" | "avoid" | "restrict";
  reason?: string | null;
};
export type Pref = {
  version: number;
  equipment: string[] | null;
  experience: string | null;
  entries: Entry[];
};
export type Option = {
  id: string;
  name: string;
  tier: "similar" | "focus" | "limited";
  reasons: string[];
  differences: string[];
  equipment: string[];
  tracking: string;
};
export const blank = (): Plan => ({
  name: "",
  description: "",
  goal: "",
  notes: "",
  split: "",
  available: [],
  workouts: [],
});
export const newItem = (exercise: Move): Item => ({ exercise, sets: [], notes: "" });
export function move<T>(rows: T[], index: number, delta: number) {
  const copy = rows.slice();
  const to = index + delta;
  if (to >= 0 && to < copy.length) copy.splice(to, 0, ...copy.splice(index, 1));
  return copy;
}
export function dayChange(plan: Plan, d: number, index: number) {
  const available = plan.available.filter((v) => v !== d);
  if (index !== -2) available.push(d);
  return {
    ...plan,
    available: available.sort(),
    workouts: plan.workouts.map((w, i) => ({
      ...w,
      weekdays:
        i === index ? [...w.weekdays.filter((x) => x !== d), d].sort() : w.weekdays.filter((x) => x !== d),
    })),
  };
}
export const metrics = (mode?: string | null) =>
  (Object.keys(fields) as Metric[]).filter((k) => {
    if (!mode) return true;
    if (k === "meters") return mode === "Distância";
    if (k === "repetitions" || k === "maxReps") return !["Tempo", "Distância"].includes(mode);
    if (k === "weightKg") return ["Carga e repetições", "Tempo", "Distância"].includes(mode);
    if (k === "addedKg")
      return ["Carga adicional e repetições", "Peso corporal e repetições", "Tempo", "Distância"].includes(
        mode,
      );
    if (k === "assistanceKg")
      return ["Assistência e repetições", "Peso corporal e repetições"].includes(mode);
    return true;
  });
export function numbers(t: Target, mode?: string | null) {
  const values: Partial<Record<Metric, number>> = {};
  for (const k of Object.keys(fields) as Metric[]) {
    const raw = String(t[k] ?? "")
      .trim()
      .replace(",", ".");
    if (!raw) continue;
    const [label, min, max] = fields[k],
      n = Number(raw);
    if (
      !metrics(mode).includes(k) ||
      !/^\d+(\.\d+)?$/.test(raw) ||
      n < min ||
      n > max ||
      (["repetitions", "maxReps", "seconds", "restSeconds", "rir"].includes(k) && !Number.isInteger(n)) ||
      (k.endsWith("Kg") && (raw.split(".")[1]?.length ?? 0) > 2)
    )
      throw Error(label + " deve estar entre " + min + " e " + max + ". Confira as casas decimais.");
    values[k] = n;
  }
  if (values.maxReps != null && (!values.repetitions || values.maxReps < values.repetitions))
    throw Error("Revise o intervalo de repetições.");
  if (
    [values.weightKg, values.addedKg, values.assistanceKg].filter((x) => x != null).length > 1 ||
    (t.bodyweight && values.weightKg != null)
  )
    throw Error("Escolha apenas uma modalidade de carga.");
  return { ...values, kind: t.kind, notes: t.notes, bodyweight: t.bodyweight };
}
export function payload(p: Plan) {
  const { name, description, goal, notes, split, available, version } = p;
  if (!name.trim()) throw Error("Dê um nome à ficha.");
  if (p.workouts.some((w) => !w.name.trim())) throw Error("Dê um nome a cada treino.");
  if (p.workouts.length > 14) throw Error("Use até 14 treinos por ficha.");
  return {
    name,
    description,
    goal,
    notes,
    split,
    available,
    version,
    workouts: p.workouts.map(({ id, name, notes, weekdays, exercises }) => ({
      id,
      name,
      notes,
      weekdays,
      exercises: exercises.map((i) => {
        if (i.exercise.archivedAt)
          throw Error("Substitua ou remova " + i.exercise.name + " em " + name + ".");
        return {
          exerciseId: i.exercise.id,
          notes: i.notes,
          sets: i.sets.map((t, j) => {
            try {
              return numbers(t, i.exercise.tracking);
            } catch (e) {
              throw Error(
                name + " • " + i.exercise.name + " • série " + (j + 1) + " — " + (e as Error).message,
              );
            }
          }),
        };
      }),
    })),
  };
}
// Execution plus rest of every set. Missing data gives null instead of a guess.
export function workoutSeconds(w: Block) {
  let total = 0;
  if (!w.exercises.length) return null;
  for (const { sets } of w.exercises) {
    if (!sets.length) return null;
    for (const t of sets) {
      const a = Number(t.seconds),
        b = Number(t.restSeconds);
      if (!a || t.restSeconds == null || String(t.restSeconds) === "" || !Number.isFinite(b)) return null;
      total += a + b;
    }
  }
  return total;
}
// Profile days are offered only while a new plan has no schedule of its own.
export const suggestedDays = (p: Plan, wanted: number[]) =>
  p.id || p.available.length || p.workouts.some((w) => w.weekdays.length) ? [] : [...wanted].sort();
export function timeNote(w: Block, minutes: number | null) {
  if (!minutes) return "";
  const own = "Seu perfil reserva " + minutes + " min por treino.";
  if (!w.exercises.length) return own;
  const seconds = workoutSeconds(w);
  if (seconds === null) return own + " Para comparar, informe execução e descanso em todas as séries.";
  const total = Math.ceil(seconds / 60);
  return (
    "Estimativa de " +
    total +
    " min, " +
    (total > minutes ? total - minutes + " min acima dos " : "dentro dos ") +
    minutes +
    " min do seu perfil. Não inclui transições."
  );
}
export function summary(p: Plan) {
  const groups = new Map<string, { direct: number; secondary: number; days: Set<number> }>();
  let count = 0,
    sets = 0,
    weekly = 0,
    duration: number | null = 0,
    days = 0;
  for (const w of p.workouts) {
    const n = w.weekdays.length,
      seconds = workoutSeconds(w);
    if (n && duration !== null) duration = seconds === null ? null : duration + seconds * n;
    for (const i of w.exercises) {
      count++;
      sets += i.sets.length;
      weekly += i.sets.length * n;
      if (!n) continue;
      for (const key of [i.exercise.muscleGroup || "Sem grupo", ...i.exercise.secondary]) {
        const g = groups.get(key) ?? { direct: 0, secondary: 0, days: new Set<number>() };
        if (key === (i.exercise.muscleGroup || "Sem grupo")) {
          g.direct += i.sets.length * n;
          w.weekdays.forEach((d) => g.days.add(d));
        } else g.secondary += i.sets.length * n;
        groups.set(key, g);
      }
    }
  }
  days = new Set(p.workouts.flatMap(w => w.weekdays)).size;
  return { groups, count, sets, weekly, days, duration: days ? duration : null };
}
export function retryKeys(uuid: () => string) {
  const keys = new Map<string, string>();
  return async function send<T>(path: string, body: unknown, run: (key: string) => Promise<T>) {
    const fingerprint = JSON.stringify([path, body]);
    const key = keys.get(fingerprint) ?? uuid();
    keys.set(fingerprint, key);
    try {
      const result = await run(key);
      keys.delete(fingerprint);
      return result;
    } catch (error) {
      const status = (error as { status?: number }).status;
      if (status && status < 500 && status !== 409) keys.delete(fingerprint);
      throw error;
    }
  };
}
