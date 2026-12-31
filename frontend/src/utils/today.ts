import { duration, keyDay, work, type Session } from "./analysis.ts";
import { questionKeys, summary, type CheckIn } from "./check-in.ts";
import { countLabel, launchOptions } from "./launch.ts";
import { dayOf, incomplete, macros, origin, totals, type Goals, type Meal, type Water } from "./meals.ts";
import type { Plan } from "./plans";
import { conflicts, hours, lasted, minutes, qualities, wokeDay, type SleepRow } from "./sleep.ts";

export type Part = "workout" | "sleep" | "checkIn" | "meals" | "water";
// "unread": this device has not read the account yet, which is different from nothing recorded.
export type Section = {
  part: Part;
  title: string;
  state: "recorded" | "none" | "unread";
  value: string;
  details: string[];
  origin?: string;
};
// Where "known" is false, an empty list only means this device has not read the account.
export type TodaySources = {
  sessions: Session[];
  workoutsKnown: boolean;
  // undefined means the plan was never read on this device.
  plan?: Plan | null;
  sleep: SleepRow[];
  sleepKnown: boolean;
  checkIn?: CheckIn;
  checkInKnown: boolean;
  meals: Meal[];
  water: Water[];
  diaryKnown: boolean;
  goals?: Goals;
};
const number = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const empty = (known: boolean) =>
  known
    ? { state: "none" as const, value: "Não registrado", details: [] }
    : { state: "unread" as const, value: "Ainda não carregado", details: ["Conecte-se para ler os dados da sua conta."] };

function workout({ sessions, workoutsKnown, plan }: TodaySources, now: Date): Section {
  const base = { part: "workout" as const, title: "Treino" },
    today = dayOf(now),
    open = sessions.filter((x) => !x.run.ended),
    done = sessions.filter((x) => work(x) && keyDay(x) === today);
  const lines = done.map((x) => {
    const ms = duration(x),
      sets = x.run.items.reduce((n, i) => n + i.sets.filter((y) => y.done).length, 0);
    return [
      x.run.name,
      ms !== null && (ms < 60000 ? "menos de 1 min" : lasted(Math.round(ms / 60000))),
      countLabel(sets, "série"),
    ]
      .filter(Boolean)
      .join(" · ");
  });
  const planned = plan === undefined ? null : launchOptions(plan, now).today.map((x) => x.name);
  const schedule = !planned || !plan ? [] : [planned.length ? "Na ficha hoje: " + planned.join(", ") : "Dia sem treino na ficha"];
  if (open.length || done.length)
    return {
      ...base,
      state: "recorded",
      value: open.length ? "Em andamento" : countLabel(done.length, "treino feito", "treinos feitos"),
      details: [...open.map((x) => x.run.name + " · aberto"), ...lines],
      origin: "Registrado no app",
    };
  const nothing = empty(workoutsKnown);
  return { ...base, ...nothing, details: [...schedule, ...nothing.details] };
}
function slept({ sleep, sleepKnown }: TodaySources, now: Date): Section {
  const base = { part: "sleep" as const, title: "Sono" },
    rows = sleep.filter((x) => wokeDay(x) === dayOf(now));
  if (!rows.length) return { ...base, ...empty(sleepKnown) };
  const clash = conflicts(sleep).some((pair) => pair.some((x) => rows.includes(x)));
  return {
    ...base,
    state: "recorded",
    value: clash ? "Registros sobrepostos" : lasted(rows.reduce((n, x) => n + minutes(x), 0)),
    details: [
      ...(clash ? ["Abra o sono e escolha qual manter."] : []),
      ...rows.map((x) => hours(x) + (x.quality === null ? "" : " · Qualidade: " + qualities[x.quality - 1]?.toLowerCase())),
    ],
    origin: rows.every((x) => x.source === "MANUAL") ? "Informado por você" : "Mais de uma origem ou outra origem",
  };
}
function answers({ checkIn: row, checkInKnown }: TodaySources): Section {
  const base = { part: "checkIn" as const, title: "Check-in" };
  if (!row) return { ...base, ...empty(checkInKnown) };
  const count = questionKeys.filter((k) => row[k] !== null).length;
  return {
    ...base,
    state: "recorded",
    value: countLabel(count, "resposta"),
    details: summary(row).split(" · "),
    origin: "Informado por você",
  };
}
function eaten({ meals, diaryKnown, goals }: TodaySources): Section {
  const base = { part: "meals" as const, title: "Refeições" };
  if (!meals.length) return { ...base, ...empty(diaryKnown) };
  const all = totals(meals),
    gaps = incomplete(all);
  return {
    ...base,
    state: "recorded",
    value: all.calories.sum === null ? "Calorias não informadas" : number(all.calories.sum) + " kcal",
    details: [
      countLabel(meals.length, "refeição", "refeições"),
      (["proteinGrams", "carbohydratesGrams", "fatGrams"] as const)
        .map((k) => macros[k].label + ": " + (all[k].sum === null ? "não informado" : number(all[k].sum) + " g"))
        .join(" · "),
      ...(gaps ? [gaps] : []),
      ...(goals?.calories ? ["Sua meta: " + number(goals.calories) + " kcal"] : []),
    ],
    origin: [...new Set(meals.map(origin))].join("; "),
  };
}
function drunk({ water, diaryKnown, goals }: TodaySources): Section {
  const base = { part: "water" as const, title: "Água" };
  if (!water.length) return { ...base, ...empty(diaryKnown) };
  return {
    ...base,
    state: "recorded",
    value: number(water.reduce((n, x) => n + x.ml, 0)) + " ml",
    details: goals?.water ? ["Sua meta: " + number(goals.water) + " ml"] : [],
    origin: "Informado por você",
  };
}
/** What was recorded today, side by side. Nothing is scored, compared or used to advise. */
export const todaySections = (data: TodaySources, now = new Date()): Section[] => [
  workout(data, now),
  slept(data, now),
  answers(data),
  eaten(data),
  drunk(data),
];
