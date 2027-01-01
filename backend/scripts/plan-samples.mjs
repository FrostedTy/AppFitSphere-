// Writes the sample plans that people review. No database, network or account.
// Run again after changing the rules: node scripts/plan-samples.mjs
import { writeFileSync } from "node:fs";
import { goals, notice, suggest, version } from "../src/catalog/generator.js";

const gym = ["Halteres", "Barra reta", "Barra W", "Rack", "Banco reto", "Banco inclinado", "Polia", "Máquina"];
const week = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const cases = [
  ["Começando na academia", "hypertrophy", "Iniciante", [1, 3, 5], 60, gym],
  ["Academia, 4 dias", "hypertrophy", "Intermediário", [1, 2, 4, 5], 60, gym],
  ["Academia, 5 dias seguidos", "hypertrophy", "Intermediário", [1, 2, 3, 4, 5], 60, gym],
  ["Força com barra, 3 dias", "strength", "Intermediário", [1, 3, 5], 75, ["Barra reta", "Rack", "Banco reto"]],
  ["Força, 6 dias", "strength", "Avançado", [1, 2, 3, 4, 5, 6], 75, gym],
  ["Em casa, sem equipamento", "habit", "Iniciante", [2, 4], 30, []],
  ["Em casa, com elástico", "endurance", "Iniciante", [1, 3, 5], 45, ["Elástico"]],
  ["Em casa, com halteres", "hypertrophy", "Iniciante", [1, 4], 45, ["Halteres"]],
  ["Halteres e banco, 4 dias", "hypertrophy", "Intermediário", [1, 2, 4, 5], 45, ["Halteres", "Banco reto"]],
  ["Praça com barra fixa", "conditioning", "Intermediário", [2, 4, 6], 40, ["Barra fixa"]],
  ["Um dia, pouco tempo", "habit", "Iniciante", [6], 20, ["Halteres"]],
  ["Todos os dias marcados", "conditioning", "Intermediário", [1, 2, 3, 4, 5, 6, 7], 40, gym],
];
const out = [
  "# Fichas de exemplo da geração de treinos",
  "",
  "Geradas pelas regras versão " +
    version +
    ", com `node scripts/plan-samples.mjs` na pasta `backend`. Não editar à mão. **Rascunho: nenhum profissional revisou ainda.**",
  "",
  "Em todas, a carga fica em branco e a orientação é terminar com cerca de 2 ou 3 repetições sobrando. O tempo inclui 5 minutos de aquecimento, o descanso e 1 minuto de troca por exercício.",
  "",
  "> " + notice,
];
cases.forEach(([title, goal, experience, days, minutes, equipment], i) => {
  const r = suggest({ goal, experience, days, minutes, equipment });
  out.push(
    "",
    "## " + (i + 1) + ". " + title,
    "",
    [goals[goal].label, experience, days.map((d) => week[d - 1]).join(", "), minutes + " min"].join(" · ") + "  ",
    "Equipamento: " + (equipment.join(", ") || "só peso corporal"),
  );
  r.draft.workouts.forEach((w, k) => {
    out.push(
      "",
      "**" + w.name + "** (" + week[w.weekdays[0] - 1] + ", cerca de " + r.explain[k].minutes + " min)",
      "",
      "| Exercício | Séries | Repetições | Descanso |",
      "| --- | ---: | ---: | ---: |",
    );
    w.exercises.forEach(({ sets }, n) => {
      const [s] = sets;
      const reps = s.seconds ? s.seconds + " s" : s.repetitions + " a " + s.maxReps;
      out.push("| " + [r.explain[k].exercises[n].name, sets.length, reps, s.restSeconds + " s"].join(" | ") + " |");
    });
  });
  out.push("", "Séries por semana: " + r.weekly.map((x) => x.group + " " + x.sets).join(", ") + ".");
  if (r.warnings.length) out.push("", "Avisos mostrados:", "", ...r.warnings.map((w) => "- " + w.text));
});
writeFileSync(new URL("../../docs/FIT_SPHERE_WORKOUT_GENERATION_SAMPLES.md", import.meta.url), out.join("\n") + "\n");
console.log("Fichas de exemplo:", cases.length);
