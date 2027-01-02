// Rules for the next load of one exercise. Same history, same answer: no randomness, network or AI.
// The numbers are a draft until a fitness professional reviews them. Raise the version on any change.
export const version = 3;

const day = 86400000;
export const limits = {
  pauseDays: 21,
  // After these, the last load is no longer offered. Longest first; least, most and aim are the share taken off.
  longPauses: [
    { days: 182, name: "6 meses", least: 0.45, most: 0.55, aim: 0.5 },
    { days: 56, name: "8 semanas", least: 0.2, most: 0.3, aim: 0.25 },
  ],
  // Largest load the plan accepts.
  load: 2000,
  reps: { step: 2, max: 20 },
  seconds: { step: 5, max: 60 },
  // A step above this share of the load asks for extra repetitions first.
  bigStep: 0.1,
  extraReps: 2,
  // A plan above the load used by more than this share is not the next step.
  farPlan: 0.25,
};
export const notice =
  "Sugestão automática para adultos saudáveis. Não substitui um profissional. Com dor ou mal-estar, não aumente e procure orientação.";

export const loadFields = {
  "Carga e repetições": "weightKg",
  "Carga adicional e repetições": "addedKg",
  "Assistência e repetições": "assistanceKg",
};
const allLoads = Object.values(loadFields);
const plates = ["Barra reta", "Barra W", "Barra hexagonal", "Smith", "Máquina", "Polia", "Anilhas"];
// Bands, kettlebells and balls have no usual step, so none is invented.
export const defaultStep = (equipment) =>
  equipment.includes("Halteres") ? 2 : equipment.some((x) => plates.includes(x)) ? 2.5 : null;

const round = (x) => Math.round(x * 100) / 100;
const number = (x) => String(round(x)).replace(".", ",");
const kg = (x) => number(x) + " kg";
const same = (xs) => xs.every((x) => x === xs[0]);

// A lighter value a person is likely to find: multiples of the step, then smaller fractions.
// share is how much of the load changes, so assistance goes up where weight goes down.
function easier(load, sign, step, [least, most], aim) {
  if (!load) return null;
  for (const unit of [step, 1, 0.5, 0.1].filter(Boolean)) {
    const [from, to] = [load * (1 - sign * least), load * (1 - sign * most)].sort((a, b) => a - b);
    const found = [];
    for (let n = Math.ceil(from / unit - 1e-9); n <= to / unit + 1e-9; n++) if (n * unit <= limits.load) found.push(round(n * unit));
    const ideal = load * (1 - sign * aim);
    found.sort((a, b) => Math.abs(a - ideal) - Math.abs(b - ideal) || sign * (a - b));
    if (found.length) return found[0];
  }
  return null;
}

const reasons = {
  archived: "Este exercício saiu do catálogo. Troque-o na ficha.",
  unsupported: "Ainda não há sugestão para este tipo de exercício.",
  no_target: "Defina na ficha a meta das séries de trabalho para receber sugestões.",
  repeated: "O exercício aparece mais de uma vez no mesmo treino, então não dá para comparar.",
  mixed_target: "As séries têm metas diferentes entre si, então não há uma sugestão única.",
  mixed_load: "As séries usaram ou pedem cargas diferentes, então não há uma sugestão única.",
  extra_load: "Este exercício foi feito com peso ou ajuda extra, então não dá para comparar só as repetições.",
  no_history: "Ainda não há treino finalizado deste exercício nesta ficha.",
  no_load: "O último treino foi registrado com 0 kg.",
};
const none = (reason) => ({ action: "none", reason, text: reasons[reason], options: [] });
const keep = (reason, text) => ({ action: "keep", reason, text, options: [] });

// sets: targets of the plan. sessions: finished workouts with this exercise, newest first, each one with
// its date, whether the exercise was repeated in it and the completed work sets.
export function advise({
  tracking,
  equipment = [],
  archived = false,
  repeated = false,
  sets,
  sessions,
  now,
  step = defaultStep(equipment),
}) {
  if (archived) return none("archived");
  const field = loadFields[tracking] ?? null;
  const timed = tracking === "Tempo";
  if (!field && !timed && tracking !== "Peso corporal e repetições") return none("unsupported");
  if (repeated) return none("repeated");

  const work = sets.filter((s) => s.kind === "work");
  if (!work.length) return none("no_target");
  const metric = timed ? "seconds" : "repetitions";
  if (!same(work.map((s) => s[metric] ?? null)) || !same(work.map((s) => s.maxReps ?? null)))
    return none("mixed_target");
  const low = work[0][metric] ?? null;
  const top = timed ? low : (work[0].maxReps ?? low);
  const extra = (s) => allLoads.some((k) => k !== field && s[k]);
  if (work.some(extra)) return none("extra_load");
  const loadOf = (s) => (field ? (s[field] ?? null) : null);
  if (!same(work.map(loadOf))) return none("mixed_load");
  const planned = loadOf(work[0]);

  const [last, before] = sessions;
  if (!last) return low == null ? none("no_target") : none("no_history");
  if (last.repeated) return none("repeated");
  if (last.sets.some(extra)) return none("extra_load");
  if (!same(last.sets.map(loadOf))) return none("mixed_load");
  const used = loadOf(last.sets[0]);
  if (field && (used == null || (field === "weightKg" && !used))) return none("no_load");

  // Less assistance is harder; more weight is harder.
  const sign = field === "assistanceKg" ? -1 : 1;
  const loaded = (value) => ({ [field]: value });
  const stay = { kind: "keep", set: field && loaded(used) };
  const lighter = (range, aim) => {
    const value = easier(used, sign, step, range, aim);
    return value == null ? [] : [{ kind: "lower", set: loaded(value) }];
  };
  const eased = field && planned != null && planned * sign < used * sign;
  const reached = (s, goal) => s.sets.length >= work.length && s.sets.every((x) => (x[metric] ?? 0) >= goal);

  const long = limits.longPauses.find((x) => now - last.at > x.days * day);
  if (long) {
    const text = "Faz mais de " + long.name + " que você fez este exercício neste treino. ";
    if (!field) return keep("long_pause", text + "Comece abaixo da meta e pare antes do seu limite.");
    if (planned != null && planned * sign <= used * (sign - long.least) + 1e-9)
      return keep("long_pause", text + "A ficha já está bem mais leve que a última vez. Comece por ela.");
    const options = lighter([long.least, long.most], long.aim);
    if (!options.length) return keep("long_pause", text + "Recomece bem mais leve que a última vez.");
    return {
      action: "choose",
      reason: "long_pause",
      text: text + "Recomece mais leve, mesmo que pareça fácil, e suba aos poucos.",
      options,
    };
  }
  // Without a load in the plan, a first try that was too heavy is not saved as it was.
  const below = (limit) => last.sets.filter((x) => (x[metric] ?? 0) <= limit).length > last.sets.length / 2;
  if (field && planned == null && low != null && below(low - 1)) {
    const text =
      "Você usou " + kg(used) + (sign < 0 ? " de ajuda" : "") + ", e a maioria das séries ficou abaixo de " + low + " repetições. ";
    const options = below(low / 2) ? lighter([0.15, 0.25], 0.2) : lighter([0.05, 0.15], 0.1);
    if (!options.length) return keep("first_heavy", text + "Tente mais leve no próximo treino.");
    return { action: "save", reason: "first_heavy", text: text + "Comece mais leve.", options };
  }
  if (now - last.at > limits.pauseDays * day) {
    const text = "Faz mais de " + limits.pauseDays + " dias que você fez este exercício neste treino. ";
    if (!field) return keep("pause", text + "Mantenha a meta e veja como se sente.");
    if (eased) return keep("pause", text + "A ficha já está mais leve que a última vez.");
    const options = [stay, ...lighter([0.05, 0.15], 0.1)];
    return {
      action: "choose",
      reason: "pause",
      text: text + (options[1] ? "Escolha entre a última carga e uma mais leve." : "Comece pela última carga."),
      options,
    };
  }
  if (field && planned == null)
    return {
      action: "save",
      reason: "first_load",
      text: "A ficha está sem carga. Você usou " + kg(used) + (sign < 0 ? " de ajuda" : "") + " no último treino.",
      options: [{ kind: "save", set: loaded(used) }],
    };
  if (low == null) return none("no_target");

  const streak =
    before && !before.repeated && !before.sets.some(extra) && last.at - before.at <= limits.pauseDays * day
      ? [last, before].filter((s) => s.sets.every((x) => loadOf(x) === used))
      : [last];
  const twice = (check) => streak.length === 2 && streak.every(check);
  const unit = timed ? " segundos" : " repetições";

  // The person already trains with more than the plan asks, often after using a suggestion for one day.
  const behind =
    field && planned * sign < used * sign && reached(last, low)
      ? {
          action: "save",
          reason: "behind",
          text:
            "Você usou " + kg(used) + (sign < 0 ? " de ajuda" : "") + " e completou as séries. A ficha ainda pede " + kg(planned) + ".",
          options: [{ kind: "save", set: loaded(used) }],
        }
      : null;

  // The plan asks for much more than the person used, as after a pause. Going back to it at once is a jump.
  const far = field && used > 0 && (planned - used) * sign > used * limits.farPlan + 1e-9;
  const ahead = far
    ? {
        action: "save",
        reason: "ahead",
        text:
          "Você usou " + kg(used) + (sign < 0 ? " de ajuda" : "") + ". A ficha pede " + kg(planned) +
          ", bem mais difícil. Guarde o que você usou e suba aos poucos.",
        options: [{ kind: "save", set: loaded(used) }],
      }
    : null;

  if (reached(last, top)) {
    const goal = "Você chegou a " + top + unit + " em todas as séries";
    if (last.sets.some((s) => s.rir === 0 || s.rpe >= 10))
      return ahead ?? keep("max_effort", goal + ", mas com esforço máximo. Repita antes de aumentar.");
    if (!twice((s) => reached(s, top)))
      return ahead ?? behind ?? keep("repeat", goal + ". Repita no próximo treino para confirmar.");
    const done = goal + ", em dois treinos seguidos";

    if (!field) {
      const { step: size, max } = timed ? limits.seconds : limits.reps;
      if (top >= max)
        return keep("ceiling", done + ". Daqui em diante, o app não aumenta mais a meta deste exercício.");
      const gain = Math.min(size, max - top);
      const set = timed
        ? { seconds: top + gain }
        : { repetitions: low + gain, ...(work[0].maxReps != null && { maxReps: top + gain }) };
      const range = !timed && low !== top ? low + gain + " a " + (top + gain) : top + gain;
      return {
        action: "up",
        reason: "top",
        text: done + ". Tente " + range + unit + ".",
        options: [{ kind: "up", set }],
      };
    }

    if (sign < 0 && !used) return keep("no_help", done + ", já sem ajuda.");
    if (step == null)
      return ahead ?? keep("no_step", done + ". O app não sabe o próximo peso deste equipamento. Aumente só se for pouco.");
    const next = Math.max(0, round(used + sign * step));
    if (next > limits.load) return keep("ceiling", done + ".");
    if (!far && planned * sign >= next * sign) return keep("already", "A ficha já pede mais do que você usou. Siga a ficha.");
    const more = top + limits.extraReps;
    if (Math.abs(next - used) > used * limits.bigStep + 1e-9 && !twice((s) => reached(s, more)))
      return ahead ?? {
        ...keep(
          "reps_first",
          done + ". O próximo passo, " + kg(next) + ", é grande. Antes, tente " + more + " repetições com " + kg(used) + ".",
        ),
        goal: { repetitions: more },
      };
    return {
      action: "up",
      reason: "top",
      text:
        done + ". Tente " + kg(next) + (sign < 0 ? " de ajuda" : "") + ", voltando a mirar " + low + unit + ".",
      options: [{ kind: "up", set: loaded(next) }],
    };
  }

  const missed = (s) =>
    s.sets.filter((x) => (x[metric] ?? 0) < low).length > Math.max(work.length, s.sets.length) / 2;
  // Without a load there is nothing to lower, so the answer is the same as inside the range.
  if (field && twice(missed)) {
    if (eased) return keep("already", "A ficha já está mais leve que a última vez. Siga a ficha.");
    const options = [stay, ...lighter([0.05, 0.1], 0.05)];
    return {
      action: "choose",
      reason: "below",
      text:
        "Nos dois últimos treinos, a maioria das séries ficou abaixo de " + low + unit + ". " +
        (options[1] ? "Você pode manter ou deixar mais leve." : "Mantenha e tente de novo."),
      options,
    };
  }
  return ahead ?? behind ?? keep(
    "in_range",
    (field ? "Mantenha a carga" : "Mantenha a meta") +
      (last.sets.length < work.length ? " e tente completar todas as séries." : " e tente mais" + unit + " quando se sentir bem."),
  );
}
