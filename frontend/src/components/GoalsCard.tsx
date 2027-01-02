import React from "react";
import { Text, View } from "react-native";
import type { TrainingService } from "../services/training";
import { goalKeys, goalLabels, goalsDraft, goalsOf, type GoalsDraft } from "../utils/meals";
import { Btn, Field, s } from "./PlanEditor";

export function GoalsCard({
  db,
  change,
  draft,
  set,
}: {
  db: TrainingService;
  change: (action: () => void, done: string) => boolean;
  // Kept by the screen, so other cards can open the editor.
  draft: GoalsDraft | null;
  set: (draft: GoalsDraft | null) => void;
}) {
  const goals = db.meals.read().goals;
  // Saving without knowing the current goals would erase them.
  if (!goals) return <Text style={s.muted}>Conecte-se uma vez para carregar e definir suas metas.</Text>;
  if (!draft)
    return (
      <Btn
        t={goalKeys.some((k) => goals[k] !== null) ? "Editar minhas metas" : "Definir minhas metas"}
        go={() => set(goalsDraft(goals))}
      />
    );
  return (
    <View style={s.card}>
      <Text style={s.tag}>MINHAS METAS POR DIA</Text>
      <Text style={s.muted}>
        Todas são opcionais. Aqui o app não calcula nem sugere valores: use os seus ou os que um profissional indicou. Em
        branco fica sem meta.
      </Text>
      <View style={s.row}>
        {goalKeys.map((k) => (
          <Field
            key={k}
            num
            label={"Meta: " + goalLabels[k].label + " (" + goalLabels[k].unit + ")"}
            value={draft[k]}
            max={8}
            change={(x) => set({ ...draft, [k]: x.replace(/[^\d.,]/g, "") })}
          />
        ))}
      </View>
      <Btn
        t="Salvar metas"
        on
        go={() => {
          if (change(() => db.meals.setGoals(goalsOf(draft)), "Metas salvas.")) set(null);
        }}
      />
      <Btn t="Cancelar" label="Cancelar metas" go={() => set(null)} />
    </View>
  );
}
