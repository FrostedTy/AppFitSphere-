// Calorie adjustment by the weight trend. Proposal waiting for a dietitian: see docs/FIT_SPHERE_ADAPTIVE_NUTRITION_PLAN.md.
// It never suggests eating less. Change RULE whenever a limit changes.
export const RULE = 2;
export const limits = {
  days: 10, // complete days in the two weeks
  weighings: 3, // days with a weighing in each week
  fastDrop: -0.7, // percent per week
  farFromGoal: 0.15,
  maxStep: 150,
  // Goals below this many kcal get a notice and no suggestion. Empty until a dietitian decides, and the adjustment
  // stays off without it.
  lowGoal: null,
};
const DAY = 86400000;
export const shift = (day, n) => new Date(Date.parse(day) + n * DAY).toISOString().slice(0, 10);

// Expected change of weight, in percent per week.
export const intents = {
  maintain: { label: "manter o peso", low: -0.25, high: 0.25 },
  gain: { label: "ganhar peso devagar", low: 0.1, high: 0.25 },
  lose: { label: "perder peso devagar", low: -0.5, high: -0.25 },
};

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const show = (n, digits = 0) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: digits }).format(n);
const date = (day) => day.split("-").reverse().join("/");

export const step = (goal) => Math.min(limits.maxStep, Math.max(50, Math.round((goal * 0.05) / 50) * 50));

/**
 * today: local day. todayDone: the person already marked today as complete.
 * days: [{ day, calories }], complete days only, with null when a meal has no calories.
 * weights: [{ day, kg }]. goalDay: local day of the last change in the goals.
 */
export function review({ intent, today, todayDone, goal, goalDay, days, weights }) {
  const end = todayDone ? today : shift(today, -1),
    start = shift(end, -13),
    middle = shift(end, -6);
  const inside = (x) => x.day >= start && x.day <= end;
  // One value per day, so weighing three times in a morning is still a single day.
  const perDay = new Map();
  for (const x of weights.filter(inside)) perDay.set(x.day, [...(perDay.get(x.day) ?? []), x.kg]);
  const weeks = [[], []];
  for (const [day, list] of perDay) weeks[day < middle ? 0 : 1].push(mean(list));
  const usable = days.filter((x) => inside(x) && x.calories !== null);
  const result = {
    kind: "missing",
    alert: false,
    period: { from: start, to: end },
    days: usable.length,
    weighings: weeks.map((x) => x.length),
    rate: null,
    suggested: null,
    lines: [],
  };
  const say = (kind, ...lines) => ({ ...result, kind, lines: [...result.lines, ...lines] });

  if (weeks.every((x) => x.length >= limits.weighings)) {
    const [before, after] = weeks.map(mean);
    // Rounded first, so the number on screen is the one the rule used.
    const rate = Math.round(((after - before) / before) * 10000) / 100 || 0;
    result.rate = rate;
    result.lines.push(
      "Seu peso médio passou de " + show(before, 1) + " kg para " + show(after, 1) + " kg de uma semana para a outra: " +
        (rate ? (rate > 0 ? "aumento" : "queda") + " de " + show(Math.abs(rate), 2) + "%." : "sem variação."),
    );
    // Said even when there is not enough data for a suggestion.
    if (rate < limits.fastDrop) {
      result.alert = true;
      result.lines.push(
        "É uma queda rápida. Procure um nutricionista ou médico antes de mudar sua alimentação, principalmente se ela não foi planejada.",
      );
    }
  }
  if (!goal) return say("goal", "Defina sua meta de calorias em Minhas metas. O app não propõe um número inicial.");
  if (limits.lowGoal !== null && goal < limits.lowGoal)
    return say(
      "low",
      "Sua meta de " + show(goal) + " kcal é baixa para a maioria dos adultos. Por isso o app não compara nem sugere um número. Um nutricionista ou médico pode avaliar com você.",
    );
  if (goalDay && goalDay > start)
    return say(
      "waiting",
      "Suas metas mudaram em " + date(goalDay) + ". O app espera 14 dias com as mesmas metas antes de comparar.",
    );
  const missing = [
    usable.length < limits.days &&
      limits.days + " dias completos, com calorias em todas as refeições (você tem " + usable.length + ")",
    ...weeks.map(
      (x, i) =>
        x.length < limits.weighings &&
        "pesagens em " + limits.weighings + " dias da " + (i ? "segunda" : "primeira") + " semana (você tem " + x.length + ")",
    ),
  ].filter(Boolean);
  if (missing.length)
    return say("missing", "De " + date(start) + " a " + date(end) + ", ainda falta: " + missing.join("; ") + ".");

  const { label, low, high } = intents[intent],
    { rate } = result;
  if (rate > high)
    return say(
      "above",
      "O peso ficou acima da faixa para " + label + ". O app não sugere reduzir calorias. Um nutricionista pode avaliar com você.",
    );
  if (rate >= low) return say("keep", "Está na faixa para " + label + ". Sugestão: manter a meta de " + show(goal) + " kcal.");
  // Without eating close to the goal, a new number would not explain the weight.
  const eaten = mean(usable.map((x) => x.calories));
  if (Math.abs(eaten - goal) > goal * limits.farFromGoal)
    return say(
      "far",
      "O peso ficou abaixo da faixa para " + label + ", mas você registrou em média " + show(eaten) +
        " kcal por dia, longe da meta de " + show(goal) + " kcal. Por isso o app não sugere um número.",
    );
  const suggested = goal + step(goal);
  return {
    ...say(
      "up",
      "O peso ficou abaixo da faixa para " + label + ". Sugestão: passar a meta de " + show(goal) + " para " +
        show(suggested) + " kcal por dia.",
    ),
    suggested,
  };
}
