import React, { useState } from "react";
import { Text, View } from "react-native";
import type { TrainingService } from "../services/training";
import {
  asksAboutGoal, goalKeys, goalLabels, goalsDraft, goalsOf, isLowGoal, lowGoalNotice, type GoalsDraft,
} from "../utils/meals";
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
  const { goals, lowGoal } = db.meals.read();
  // The value the notice was about. Typing another one asks again.
  const [asked, ask] = useState<string | null>(null);
  // Saving without knowing the current goals would erase them.
  if (!goals) return <Text style={s.muted}>Conecte-se uma vez para carregar e definir suas metas.</Text>;
  if (!draft)
    return (
      <Btn
        t={goalKeys.some((k) => goals[k] !== null) ? "Editar minhas metas" : "Definir minhas metas"}
        go={() => set(goalsDraft(goals))}
      />
    );
  const asking = asked === draft.calories && asksAboutGoal(draft, goals, lowGoal),
    unchanged = draft.calories === goalsDraft(goals).calories;
  const close = () => {
    ask(null);
    set(null);
  };
  const save = () => {
    if (change(() => db.meals.setGoals(goalsOf(draft)), "Metas salvas.")) close();
  };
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
      {(asking || (unchanged && isLowGoal(goals.calories, lowGoal))) && (
        <Text accessibilityLiveRegion="polite" style={s.text}>
          {lowGoalNotice}
        </Text>
      )}
      {asking ? (
        <>
          <Btn t="Corrigir" label="Corrigir a meta de calorias" on go={() => ask(null)} />
          <Btn t="Salvar assim mesmo" label="Salvar a meta de calorias assim mesmo" go={save} />
        </>
      ) : (
        <Btn t="Salvar metas" on go={() => (asksAboutGoal(draft, goals, lowGoal) ? ask(draft.calories) : save())} />
      )}
      <Btn t="Cancelar" label="Cancelar metas" go={close} />
    </View>
  );
}
