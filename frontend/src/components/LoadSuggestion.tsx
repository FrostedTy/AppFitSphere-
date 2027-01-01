import React, { useState } from "react";
import { Text, View } from "react-native";
import { fields, type Metric } from "../utils/plans";
import {
  parseValues,
  sameValues,
  typed,
  valuesText,
  type Suggested,
  type Values,
} from "../utils/progression";
import { Btn, Field, s } from "./ui";

export type LoadActions = {
  save: (kind: Suggested["options"][number]["kind"], values: Values) => Promise<void>;
  undo: () => Promise<void>;
  step: (value: number | null) => Promise<void>;
  refuse: () => void;
};
/** One suggestion. The plan never changes without a confirmation, and today never changes the plan. */
export function LoadSuggestion({
  row,
  mode,
  name,
  notice,
  today,
  busy,
  actions,
  ask,
  run,
  safe,
}: {
  row: Suggested;
  mode: string | null;
  name?: string;
  notice: string;
  // Only while the workout is open.
  today?: { open: number; values: Values | null; changed: boolean; use: (v: Values) => void; back: () => void };
  busy: boolean;
  actions: LoadActions;
  ask: (x: { message: string; go: () => void }) => void;
  run: (fn: () => Promise<void>) => void;
  safe: (fn: () => void) => void;
}) {
  const [index, pick] = useState(0),
    [text, type] = useState(() => typed(row.options[0]?.set ?? {})),
    [stepping, editStep] = useState<string>();
  const option = row.options[index];
  let values: Values | null = null;
  try {
    if (option) values = parseValues(text, mode);
  } catch {
    // Shown when the person presses a button.
  }
  const wanted = option ? values : (row.saved?.after ?? null);
  const inUse = !!today?.changed && !!today.values && !!wanted && sameValues(today.values, wanted);
  const inPlan = !!values && !!row.planned && sameValues(values, row.planned);
  const canStep = row.step !== undefined && ["top", "reps_first", "no_step"].includes(row.reason);
  const choose = (i: number) => {
    pick(i);
    type(typed(row.options[i].set));
  };
  return (
    <View style={s.card}>
      <Text style={s.tag}>SUGESTÃO DO APP</Text>
      {!!name && <Text style={s.h}>{name}</Text>}
      <Text style={option ? s.text : s.muted}>{row.text}</Text>
      {row.saved && (
        <>
          <Text style={s.text}>
            Na ficha: {valuesText(row.saved.after)}. Antes: {valuesText(row.saved.before)}.
          </Text>
          <Btn
            t="Desfazer"
            label={"Desfazer: voltar para " + valuesText(row.saved.before) + " na ficha"}
            off={busy}
            go={() =>
              ask({
                message: "Voltar a ficha ao valor anterior: " + valuesText(row.saved!.before) + "?",
                go: () => run(actions.undo),
              })
            }
          />
        </>
      )}
      {option && (
        <>
          {row.options.length > 1 && (
            <View style={s.row}>
              {row.options.map((o, i) => (
                <Btn
                  key={o.kind}
                  t={(o.kind === "keep" ? "Manter " : "Mais leve: ") + valuesText(o.set)}
                  on={i === index}
                  go={() => choose(i)}
                />
              ))}
            </View>
          )}
          <View style={s.row}>
            {(Object.keys(option.set) as Metric[]).map((k) => (
              <Field
                key={k}
                num
                max={10}
                label={k === "maxReps" ? "Até" : fields[k][0]}
                value={text[k]}
                change={(v: string) => type({ ...text, [k]: v })}
              />
            ))}
          </View>
        </>
      )}
      {today?.changed && today.values && (
        <Text style={s.text}>No treino de hoje: {valuesText(today.values)}.</Text>
      )}
      <View style={s.row}>
        {!!today?.open && !!(option || row.saved) && !inUse && !(today.values && wanted && sameValues(today.values, wanted)) && (
          <Btn
            t="Usar hoje"
            on={!!option}
            off={busy}
            go={() => safe(() => today.use(option ? parseValues(text, mode) : row.saved!.after))}
          />
        )}
        {!!today?.changed && <Btn t="Voltar à meta inicial" off={busy} go={() => safe(today.back)} />}
        {option && !inPlan && (
          <Btn
            t="Salvar na ficha"
            on={!today?.open}
            off={busy}
            go={() =>
              safe(() => {
                const next = parseValues(text, mode);
                ask({
                  message:
                    (Object.values(row.planned ?? {}).some((v) => v != null)
                      ? "Mudar a ficha de " + valuesText(row.planned!) + " para " + valuesText(next)
                      : "Guardar " + valuesText(next) + " na ficha,") +
                    " em todas as séries de trabalho deste exercício? Vale a partir do próximo treino.",
                  go: () => run(() => actions.save(option.kind, next)),
                });
              })
            }
          />
        )}
        {option && <Btn t="Agora não" off={busy} go={() => safe(actions.refuse)} />}
      </View>
      {canStep &&
        (stepping === undefined ? (
          <Btn
            t={row.step == null ? "Informar o aumento do equipamento" : "Aumento de " + valuesText({ weightKg: row.step }) + " · Corrigir"}
            off={busy}
            go={() => editStep(row.step == null ? "" : String(row.step).replace(".", ","))}
          />
        ) : (
          <>
            <Text style={s.muted}>
              Menor aumento que você consegue fazer neste exercício, em kg. O app lembra para as próximas vezes.
            </Text>
            <Field num max={6} label="Aumento (kg)" value={stepping} change={editStep} />
            <View style={s.row}>
              <Btn
                t="Salvar aumento"
                off={busy}
                go={() =>
                  safe(() => {
                    const value = parseValues({ weightKg: stepping }, "Carga e repetições").weightKg!;
                    if (value < 0.1 || value > 50) throw Error("O aumento deve estar entre 0,1 e 50 kg.");
                    run(() => actions.step(value));
                  })
                }
              />
              <Btn t="Cancelar" go={() => editStep(undefined)} />
            </View>
          </>
        ))}
      {option && <Text style={s.muted}>{notice}</Text>}
    </View>
  );
}
