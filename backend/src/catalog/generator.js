import { catalog } from "./data.js";

// Rules for the suggested plan. Same answers, same plan: no randomness, clock, network or AI.
// The numbers are a draft until a fitness professional reviews them. Raise the version on any change.
export const version = 1;

// Short, reviewed list. The catalog's own difficulty is not enough: it calls a pull-up "beginner".
// "+" is never offered to beginners. "~" has no load and is used only when nothing better is available.
// "!" is hard with body weight alone and asks for fewer repetitions. "-" is for who has no flat bench.
// Left out on purpose: jumps, and bands that need an anchor, because the profile does not ask about one.
const list = {
  chest: `Machine_Bench_Press Dumbbell_Bench_Press Barbell_Bench_Press_-_Medium_Grip Incline_Dumbbell_Press
    Leverage_Incline_Chest_Press Barbell_Incline_Bench_Press_-_Medium_Grip Smith_Machine_Bench_Press
    Standing_Cable_Chest_Press +Dumbbell_Floor_Press +One-Arm_Kettlebell_Floor_Press
    fitsphere:Standing_Band_Chest_Press +~Pushups +~Push-Up_Wide ~Incline_Push-Up ~fitsphere:Knee_Push-Up`,
  fly: "Butterfly Dumbbell_Flyes Cable_Crossover Incline_Dumbbell_Flyes Low_Cable_Crossover",
  row: `Seated_Cable_Rows Leverage_Iso_Row One-Arm_Dumbbell_Row Bent_Over_Two-Dumbbell_Row
    Bent_Over_Barbell_Row Dumbbell_Incline_Row Smith_Machine_Bent_Over_Row +Two-Arm_Kettlebell_Row
    -fitsphere:Unsupported_One_Arm_Dumbbell_Row fitsphere:Seated_Band_Row fitsphere:Bent_Over_Band_Row
    fitsphere:One_Arm_Band_Row Suspended_Row Inverted_Row ~fitsphere:Prone_Row_Without_Load`,
  pull: `Wide-Grip_Lat_Pulldown V-Bar_Pulldown Underhand_Cable_Pulldowns One_Arm_Lat_Pulldown +!Pullups
    +!Chin-Up Band_Assisted_Pull-Up fitsphere:Overhead_Band_Pulldown ~fitsphere:Prone_Lat_Pull`,
  press: `Machine_Shoulder_Military_Press Seated_Dumbbell_Press Standing_Dumbbell_Press
    Standing_Military_Press Smith_Machine_Overhead_Shoulder_Press Cable_Shoulder_Press
    Arnold_Dumbbell_Press Two-Arm_Kettlebell_Military_Press Shoulder_Press_-_With_Bands
    +~!fitsphere:Pike_Push-Up`,
  lateral: `Side_Lateral_Raise Seated_Side_Lateral_Raise Standing_Low-Pulley_Deltoid_Raise
    One-Arm_Side_Laterals Lateral_Raise_-_With_Bands`,
  rear: `Reverse_Machine_Flyes Reverse_Flyes Cable_Rear_Delt_Fly Face_Pull Band_Pull_Apart
    ~fitsphere:Prone_T_Raise`,
  squat: `Leg_Press Hack_Squat Goblet_Squat fitsphere:Dumbbell_Goblet_Squat Barbell_Squat
    Smith_Machine_Squat Dumbbell_Squat fitsphere:Band_Squat ~Bodyweight_Squat`,
  lunge: `Dumbbell_Lunges Leg_Extensions Split_Squat_with_Dumbbells Dumbbell_Rear_Lunge Barbell_Lunge
    Dumbbell_Step_Ups ~Split_Squats ~Bodyweight_Walking_Lunge ~Step-up_with_Knee_Raise`,
  hinge: `Romanian_Deadlift Stiff-Legged_Dumbbell_Deadlift Trap_Bar_Deadlift Barbell_Deadlift
    Smith_Machine_Stiff-Legged_Deadlift Pull_Through fitsphere:Single_Leg_Dumbbell_Romanian_Deadlift
    Kettlebell_One-Legged_Deadlift fitsphere:Band_Stiff_Legged_Deadlift
    ~fitsphere:Single_Leg_Hinge_Without_Load ~fitsphere:Long_Lever_Glute_Bridge`,
  curl: `Lying_Leg_Curls Seated_Leg_Curl Standing_Leg_Curl Barbell_Hip_Thrust
    fitsphere:Dumbbell_Glute_Bridge Ball_Leg_Curl ~fitsphere:Long_Lever_Glute_Bridge
    ~Single_Leg_Glute_Bridge ~Butt_Lift_Bridge`,
  biceps: `Dumbbell_Bicep_Curl EZ-Bar_Curl Standing_Biceps_Cable_Curl Barbell_Curl Hammer_Curls
    Machine_Preacher_Curls Dumbbell_Alternate_Bicep_Curl fitsphere:Band_Biceps_Curl`,
  triceps: `Triceps_Pushdown_-_Rope_Attachment Triceps_Pushdown Standing_Dumbbell_Triceps_Extension
    Machine_Triceps_Extension EZ-Bar_Skullcrusher Tricep_Dumbbell_Kickback
    fitsphere:Overhead_Band_Triceps_Extension ~Push-Ups_-_Close_Triceps_Position`,
  calf: `Standing_Calf_Raises Seated_Calf_Raise Calf_Press_On_The_Leg_Press_Machine
    Smith_Machine_Calf_Raise Standing_Dumbbell_Calf_Raise Calf_Raises_-_With_Bands
    ~fitsphere:Single_Leg_Bodyweight_Calf_Raise ~fitsphere:Bodyweight_Calf_Raise`,
  core: "Plank Dead_Bug Crunches Side_Bridge Reverse_Crunch Cable_Crunch Air_Bike Pallof_Press",
};
const rows = new Map(catalog.map((e) => [e.sourceKey, e]));
const pool = Object.fromEntries(
  Object.entries(list).map(([role, text]) => [
    role,
    text.split(/\s+/).map((entry, order) => {
      const [, marks, key] = entry.match(/^([+~!-]*)(.+)$/);
      const exercise = rows.get(key);
      if (!exercise) throw Error("Exercício do gerador fora do catálogo: " + key);
      const has = (mark) => marks.includes(mark);
      return { exercise, order, experienced: has("+"), plain: has("~"), hard: has("!"), floor: has("-") };
    }),
  ]),
);
export const poolIds = [...new Set(Object.values(pool).flatMap((xs) => xs.map((x) => x.exercise.id)))];

export const groups = {
  chest: { label: "Peito", roles: ["chest", "fly"], large: true },
  back: { label: "Costas", roles: ["row", "pull"], large: true },
  shoulders: { label: "Ombros", roles: ["press", "lateral", "rear"], large: true },
  quads: { label: "Quadríceps", roles: ["squat", "lunge"], large: true },
  posterior: { label: "Posterior de coxa", roles: ["hinge", "curl"], large: true },
  biceps: { label: "Bíceps", roles: ["biceps"] },
  triceps: { label: "Tríceps", roles: ["triceps"] },
  calf: { label: "Panturrilha", roles: ["calf"] },
  core: { label: "Abdômen", roles: ["core"] },
};
const groupOf = (role) => Object.keys(groups).find((g) => groups[g].roles.includes(role));
const large = Object.keys(groups).filter((g) => groups[g].large);

// Two versions of each day. The first role of a group is its main exercise; the second is used when
// the sets of the day do not fit in one exercise.
const days = {
  full: {
    label: "Corpo inteiro",
    roles: [
      ["squat", "chest", "row", "hinge", "press", "core", "biceps", "triceps", "calf"],
      ["hinge", "pull", "chest", "lunge", "lateral", "core", "triceps", "biceps", "calf"],
    ],
  },
  upper: {
    label: "Superior",
    roles: [
      ["chest", "row", "press", "pull", "fly", "lateral", "triceps", "biceps"],
      ["pull", "chest", "press", "row", "fly", "rear", "biceps", "triceps"],
    ],
  },
  lower: {
    label: "Inferior",
    roles: [
      ["squat", "hinge", "lunge", "curl", "core", "calf"],
      ["hinge", "squat", "curl", "lunge", "core", "calf"],
    ],
  },
  push: {
    label: "Empurrar",
    roles: [
      ["chest", "press", "fly", "lateral", "triceps"],
      ["press", "chest", "lateral", "fly", "triceps"],
    ],
  },
  pull: {
    label: "Puxar",
    roles: [
      ["row", "pull", "biceps", "core"],
      ["pull", "row", "biceps", "core"],
    ],
  },
};
days.legs = { ...days.lower, label: "Pernas" };
const splits = {
  1: [["full"]],
  2: [["full", "full"]],
  3: [["full", "full", "full"]],
  4: [["upper", "lower", "upper", "lower"]],
  // The lighter full day goes wherever it repeats the fewest groups on consecutive days, and last when tied.
  5: [4, 3, 2, 1, 0].map((i) => ["upper", "lower", "upper", "lower"].toSpliced(i, 0, "full")),
  6: [["push", "pull", "legs", "push", "pull", "legs"]],
};
// Same names the plan editor offers.
const splitNames = { full: "Full Body", upper: "Upper Lower", push: "Push Pull Legs" };

const splitReasons = {
  1: "Com 1 dia, cada treino trabalha o corpo inteiro.",
  2: "Com 2 dias, cada treino trabalha o corpo inteiro, para repetir os grandes grupos na semana.",
  3: "Com 3 dias, cada treino trabalha o corpo inteiro, para repetir os grandes grupos na semana.",
  4: "Com 4 dias, parte superior e inferior se alternam, duas vezes cada.",
  5: "Com 5 dias, parte superior e inferior se alternam, e um dia mais leve trabalha o corpo inteiro.",
  6: "Com 6 dias de treino, empurrar, puxar e pernas se repetem duas vezes na semana.",
};

// weekly: lowest and intended sets for each large group.
export const goals = {
  hypertrophy: {
    label: "Massa muscular",
    reps: [8, 12],
    rest: 90,
    weekly: [10, 10],
    beginner: { weekly: [6, 8] },
  },
  strength: {
    label: "Força",
    reps: [8, 12],
    rest: 90,
    main: { reps: [4, 6], rest: 150 },
    weekly: [6, 10],
    beginner: { weekly: [6, 8], main: { reps: [6, 8], rest: 150 } },
  },
  endurance: {
    label: "Resistência muscular",
    reps: [15, 20],
    rest: 60,
    weekly: [6, 10],
    beginner: { weekly: [6, 8] },
  },
  conditioning: {
    label: "Condicionamento",
    reps: [10, 15],
    rest: 60,
    weekly: [4, 8],
    beginner: { weekly: [4, 6] },
  },
  habit: { label: "Manter a rotina", reps: [8, 12], rest: 75, weekly: [4, 6] },
};
const mainRoles = ["chest", "row", "pull", "press", "squat", "hinge"];
const levels = ["Iniciante", "Intermediário", "Avançado"];
const weekdays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const warmup = 300,
  transition = 60,
  perRep = 4,
  hardReps = [5, 10],
  maxSets = 4,
  minSets = 2,
  maxOptions = 6;
export const notice =
  "Sugestão automática para adultos saudáveis. Não substitui um profissional. Procure orientação antes de começar se tiver dor, lesão, doença, gravidez ou cirurgia recente.";

const join = (xs) => xs.join(", ").replace(/, ([^,]*)$/, " e $1");
const consecutive = (dates) =>
  dates.length < 2
    ? []
    : dates.map((d, i) => [i, (i + 1) % dates.length]).filter(([a, b]) => dates[b] === (dates[a] % 7) + 1);
const groupsOf = (type) => new Set(days[type].roles[0].map(groupOf).filter((g) => groups[g].large));
const repeated = (types, pairs) =>
  pairs.filter(([a, b]) => [...groupsOf(types[a])].some((g) => groupsOf(types[b]).has(g)));

// Seconds, from the longest option of each target: better to overestimate than to run out of time.
const duration = ({ exercise, set, sets }) => {
  const sides = exercise.laterality === "Bilateral" ? 1 : 2;
  const work = sides * (set.seconds ?? set.maxReps * perRep);
  return transition + sets * work + (sets - 1) * set.restSeconds;
};
export const estimate = (items) => warmup + items.reduce((total, x) => total + duration(x), 0);

// Spread the weekly sets over the days that train the group. The lighter day only gets the minimum.
function spread(total, types) {
  const light = types.length === 3 && types.some((t) => t !== "full");
  const out = types.map((t) => (light && t === "full" ? minSets : 0));
  const open = out.flatMap((n, i) => (n ? [] : [i]));
  let left = total - out.reduce((a, b) => a + b, 0);
  open.forEach((i, k) => {
    out[i] = Math.max(minSets, Math.ceil(left / (open.length - k)));
    left -= out[i];
  });
  return out;
}

const required = ["goal", "experience", "days", "minutes", "equipment"];
// blocked and favorites: exercise IDs of this account. available: IDs that exist in the database.
export function suggest(answers, { blocked = [], favorites = [], available = poolIds } = {}) {
  const missing = required.filter(
    (k) => answers[k] == null || (k === "days" && !answers.days.length),
  );
  if (missing.length) return { status: "incomplete", version, missing };

  const { goal, experience, minutes } = answers;
  const level = levels.indexOf(experience);
  const beginner = level === 0;
  const rule = { ...goals[goal], ...(beginner && goals[goal].beginner) };
  const [lowest, intended] = rule.weekly;
  const own = new Set([...answers.equipment, "Peso corporal"]);
  const denied = new Set(blocked),
    liked = new Set(favorites),
    exists = new Set(available);
  const warnings = [];
  const warn = (code, text) => warnings.push({ code, text });

  const allowed = Object.fromEntries(
    Object.entries(pool).map(([role, entries]) => [
      role,
      entries.filter(
        ({ exercise: e, experienced, floor }) =>
          exists.has(e.id) &&
          !denied.has(e.id) &&
          !(beginner && experienced) &&
          !(floor && own.has("Banco reto")) &&
          levels.indexOf(e.difficulty) <= level &&
          e.equipment.every((x) => own.has(x)),
      ),
    ]),
  );

  const asked = [...answers.days].sort((a, b) => a - b);
  const dates = asked.slice(0, 6);
  const pairs = consecutive(dates);
  const types = splits[dates.length].reduce((best, x) =>
    repeated(x, pairs).length < repeated(best, pairs).length ? x : best,
  );

  // Barbells come first for experienced lifters who want strength and last for beginners.
  const barbell = (e) => e.equipment.includes("Barra reta");
  const rank = (e) => (beginner ? +barbell(e) : goal === "strength" ? +!barbell(e) : 0);
  const week = new Map(),
    chosen = new Map();
  const ranked = (role, used) => {
    const options = [role, ...groups[groupOf(role)].roles.filter((r) => r !== role)]
      .map((r, distance) => allowed[r].map((x) => ({ ...x, role: r, distance })))
      .flat()
      .filter((x) => !used.has(x.exercise.id));
    const score = ({ exercise: e, plain, distance, order }) => [
      +plain,
      distance,
      week.get(e.id) ?? 0,
      +!liked.has(e.id),
      rank(e),
      order,
    ];
    return options
      .map((x) => [score(x), x])
      .sort(([a], [b]) => a.map((n, i) => n - b[i]).find(Boolean) ?? 0)
      .map(([, x]) => x)
      // An exercise can be listed in two roles of the same group.
      .filter((x, i, all) => all.findIndex((y) => y.exercise.id === x.exercise.id) === i);
  };
  const pick = (role, type, variant, used) => {
    const key = [role, type, variant].join();
    const before = chosen.get(key);
    if (before && !used.has(before.exercise.id)) return before;
    const [best] = ranked(role, used);
    if (best) chosen.set(key, best);
    return best;
  };
  const target = ({ exercise: e, role, hard }) => {
    const main =
      rule.main && mainRoles.includes(role) && e.kind === "Composto" && e.equipment.every((x) => x !== "Elástico")
        ? e.tracking === "Carga e repetições" && rule.main
        : null;
    const { reps, rest } = main || rule;
    const effort = beginner ? 3 : 2;
    if (e.tracking === "Tempo") return { kind: "work", seconds: beginner ? 20 : 30, restSeconds: rest };
    const [low, high] = hard ? hardReps : role === "core" && goal !== "endurance" ? [10, 15] : reps;
    return {
      kind: "work",
      repetitions: low,
      maxReps: high,
      rir: effort,
      restSeconds: rest,
      ...(e.tracking === "Peso corporal e repetições" && { bodyweight: true }),
    };
  };

  const share = new Map(
    large.map((g) => {
      const on = types.flatMap((t, i) => (groupsOf(t).has(g) ? [i] : []));
      const sets = spread(intended, on.map((i) => types[i]));
      return [g, new Map(on.map((i, k) => [i, sets[k]]))];
    }),
  );
  const absent = Object.keys(groups).filter((g) => !groups[g].roles.some((r) => allowed[r].length));
  const seen = {};
  const sessions = types.map((type, day) => {
    const count = seen[type] ?? 0;
    seen[type] = count + 1;
    const used = new Set(),
      placed = new Map(),
      items = [];
    for (const role of days[type].roles[count % 2]) {
      const group = groupOf(role);
      let sets;
      if (groups[group].large) {
        const total = share.get(group).get(day);
        const n = placed.get(group) ?? 0;
        placed.set(group, n + 1);
        // One exercise takes up to four sets. Beyond that, a second one shares them.
        const split = total > maxSets && type !== "full";
        if (n > (split ? 1 : 0)) continue;
        sets = split ? (n ? Math.floor(total / 2) : Math.ceil(total / 2)) : Math.min(total, maxSets);
      } else sets = beginner || type === "full" || goal !== "hypertrophy" ? 2 : 3;
      const found = pick(role, type, count % 2, used);
      if (!found) {
        // No second exercise: the first one takes its sets.
        const main = items.find((x) => x.group === group);
        if (main && groups[group].large) main.sets = Math.min(maxSets, main.sets + sets);
        continue;
      }
      used.add(found.exercise.id);
      week.set(found.exercise.id, (week.get(found.exercise.id) ?? 0) + 1);
      items.push({ ...found, group, sets, set: target(found), extra: (placed.get(group) ?? 0) > 1 });
    }
    return { type, name: days[type].label, count, weekday: dates[day], items };
  });

  const weekly = (g) =>
    sessions.reduce((n, s) => n + s.items.reduce((m, x) => m + (x.group === g ? x.sets : 0), 0), 0);
  const limit = minutes * 60;
  const cut = new Set(),
    late = [];
  for (const s of sessions) {
    const over = () => estimate(s.items) > limit;
    const remove = (x) => s.items.splice(s.items.indexOf(x), 1);
    // Order agreed for the time limit: small muscles, second exercises, sets, then whole groups.
    while (over()) {
      const small = s.items.findLast((x) => !groups[x.group].large);
      const extra = s.items.findLast((x) => x.extra);
      const most = Math.max(...s.items.map((x) => x.sets));
      if (small && s.items.length > 2) {
        remove(small);
        cut.add(small.group);
      } else if (extra) {
        remove(extra);
        const main = s.items.find((x) => x.group === extra.group);
        if (main) main.sets = Math.min(maxSets, main.sets + 1);
      } else if (most > minSets) s.items.findLast((x) => x.sets === most).sets--;
      else if (s.items.length > 2)
        remove(s.items.reduce((a, b) => (weekly(b.group) >= weekly(a.group) ? b : a)));
      else {
        late.push(weekdays[s.weekday - 1]);
        break;
      }
    }
  }

  if (dates.length === 1)
    warn("one_day", "As recomendações para adultos pedem treinar os grandes grupos 2 ou mais dias por semana.");
  if (asked.length === 7) warn("rest_day", "Você marcou os 7 dias. Domingo ficou livre para descansar.");
  const clash = repeated(types, pairs);
  if (clash.length)
    warn(
      "consecutive",
      "Estes dias seguidos repetem grupos: " +
        clash.map(([a, b]) => weekdays[dates[a] - 1] + " e " + weekdays[dates[b] - 1]).join("; ") +
        ". Se puder, deixe um dia entre eles.",
    );
  const names = (keys) => join(keys.map((g) => groups[g].label.toLowerCase()));
  if (absent.length)
    warn(
      "missing",
      "Não achei opção para " + names(absent) + " com seu nível, equipamentos e bloqueios.",
    );
  const totals = large.map((g) => ({ group: groups[g].label, sets: weekly(g), lowest, intended, key: g }));
  const low = totals.filter((x) => x.sets < lowest && !absent.includes(x.key));
  if (cut.size)
    warn("time_cut", "Para caber no tempo, tirei de um ou mais treinos: " + names([...cut]) + ".");
  if (low.length)
    warn(
      "low_volume",
      "Abaixo de " + lowest + " séries por semana: " + names(low.map((x) => x.key)) + ".",
    );
  if (late.length)
    warn("over_time", "Mesmo reduzido, o treino passa do seu tempo em: " + join(late) + ".");
  if (goal === "conditioning")
    warn("no_cardio", "Esta ficha cobre só a parte muscular. Ela não inclui exercícios aeróbicos.");
  const all = sessions.flatMap((s) => s.items);
  if (goal === "strength" && !all.some((x) => x.set.maxReps === rule.main.reps[1]))
    warn("no_load", "Sem pesos, o treino de força fica limitado. Usei mais repetições.");

  const describe = (x) => ({
    exerciseId: x.exercise.id,
    name: x.exercise.name,
    muscleGroup: x.exercise.muscleGroup,
    secondary: x.exercise.secondary,
    equipment: x.exercise.equipment,
    tracking: x.exercise.tracking,
    seconds: duration(x),
    why: why(x),
  });
  const why = (x) => [
    "Treina " + groups[groupOf(x.role)].label.toLowerCase(),
    ...(liked.has(x.exercise.id) ? ["Está nos seus favoritos"] : []),
    x.exercise.equipment.every((k) => k === "Peso corporal")
      ? "Não precisa de equipamento"
      : "Usa o que você tem: " + join(x.exercise.equipment.filter((k) => k !== "Peso corporal")).toLowerCase(),
    ...(x.plain && answers.equipment.length ? ["Sem carga"] : []),
  ];
  const range = ([a, b]) => a + " a " + b;
  const reasons = [
    splitReasons[dates.length],
    "Pelo objetivo " + goals[goal].label.toLowerCase() + ", a base é de " + range(rule.reps) +
      " repetições com " + rule.rest + " s de descanso." +
      (rule.main && !warnings.some((w) => w.code === "no_load")
        ? " Nos exercícios principais com peso, " + range(rule.main.reps) + " com " + rule.main.rest + " s."
        : ""),
    beginner
      ? "Para iniciante, ficaram de fora os exercícios mais difíceis, e a meta é terminar com 3 repetições sobrando."
      : "A meta é terminar cada série com 2 repetições sobrando.",
  ];
  const workouts = sessions.filter((s) => s.items.length);
  if (!workouts.length) return { status: "empty", version, warnings };
  return {
    status: "ready",
    version,
    notice,
    warmup,
    warnings,
    reasons,
    weekly: totals.map(({ key, ...x }) => x),
    draft: {
      name: "Sugestão: " + goals[goal].label,
      description:
        "Sugestão do app, regras versão " + version + ". Não substitui a orientação de um profissional.",
      goal: goals[goal].label,
      notes: "Escolha uma carga que termine cada série com cerca de 2 ou 3 repetições sobrando.",
      split: splitNames[types.includes("upper") ? "upper" : types[0]],
      available: asked,
      workouts: workouts.map((s) => ({
        name: s.name + (seen[s.type] > 1 ? " " + "ABC"[s.count] : ""),
        notes: null,
        weekdays: [s.weekday],
        exercises: s.items.map((x) => ({
          exerciseId: x.exercise.id,
          notes: null,
          sets: Array.from({ length: x.sets }, () => ({ ...x.set })),
        })),
      })),
    },
    explain: workouts.map((s) => ({
      minutes: Math.ceil(estimate(s.items) / 60),
      // Same group and same rules, so a swap never brings in something the person refused.
      exercises: s.items.map((x) => ({
        ...describe(x),
        options: ranked(x.role, new Set(s.items.map((y) => y.exercise.id)))
          .slice(0, maxOptions)
          .map((y) => {
            const option = { ...y, sets: x.sets, set: target(y) };
            return { ...describe(option), set: option.set };
          }),
      })),
    })),
  };
}
