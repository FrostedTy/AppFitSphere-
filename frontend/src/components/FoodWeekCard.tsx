import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import type { TrainingService } from "../services/training";
import { foodWeek, MIN_DAYS, SNOOZE_DAYS, type ReviewChoice } from "../utils/food-week";
import { macroKeys, macros, shiftDay, showDay, type Macro } from "../utils/meals";
import { Btn, s } from "./PlanEditor";

const show = (n: number, key: Macro) => new Intl.NumberFormat("pt-BR").format(Math.round(n)) + " " + macros[key].unit;
const store = "meals-review";

/** Averages of the days marked as complete, next to the person's own goals. It never fills a goal in. */
export function FoodWeekCard({
  db,
  today,
  change,
  editGoals,
}: {
  db: TrainingService;
  today: string;
  change: (action: () => void, done: string) => boolean;
  editGoals: () => void;
}) {
  const [long, setLong] = useState(false);
  const book = db.meals.read(),
    choice = db.read<ReviewChoice>(store) ?? {};
  const { week, month, review } = useMemo(
    () => foodWeek(book, today, choice),
    // The version changes with every record, mark or goal.
    [book.version, today, choice.off, choice.until],
  );
  // Absent while the server does not know this feature.
  if (!book.completeDays) return null;
  const { days, values } = long ? month : week,
    length = long ? 28 : 7,
    enough = days.length >= MIN_DAYS;
  const answer = (value: ReviewChoice, done: string) => change(() => db.write(store, value), done);
  return (
    <>
      <View style={s.card}>
        <Text style={s.tag}>MINHA SEMANA ALIMENTAR</Text>
        <View style={s.row}>
          <Btn t="7 dias" label="Ver os últimos 7 dias" on={!long} go={() => setLong(false)} />
          <Btn t="28 dias" label="Ver os últimos 28 dias" on={long} go={() => setLong(true)} />
        </View>
        <Text style={s.text}>
          {days.length
            ? days.length + " de " + length + (days.length === 1 ? " dias marcado como completo." : " dias marcados como completos.")
            : "Nenhum dia completo neste período."}
        </Text>
        {!enough && (
          <Text style={s.muted}>
            {days.length ? "Dias: " + days.map((d) => showDay(d).slice(0, 5)).join(", ") + ". " : ""}
            Ainda não dá para comparar. As médias aparecem a partir de {MIN_DAYS} dias completos. Marcar é opcional e
            fica abaixo do total do dia.
          </Text>
        )}
        {enough && (
          <>
            {macroKeys.map((k) => {
              const { mean, days: n } = values[k],
                goal = book.goals?.[k];
              return (
                <View key={k} style={{ gap: 2 }}>
                  <Text style={s.h}>{macros[k].label}</Text>
                  <Text style={s.text}>
                    {mean === null ? "Sem média: poucos dias com esse valor" : "Média de " + show(mean, k) + " por dia"}
                    {goal ? " · meta " + show(goal, k) : ""}
                  </Text>
                  {n < days.length && (
                    <Text style={s.muted}>
                      Valor informado em {n} de {days.length} dias completos.
                    </Text>
                  )}
                </View>
              );
            })}
            <Text style={s.muted}>
              Só entram os dias que você marcou. São valores aproximados, e o app não avalia sua alimentação.
            </Text>
          </>
        )}
        {choice.off && (
          <Btn
            t="Voltar a comparar com as metas"
            go={() => answer({}, "O aviso de rever metas pode aparecer de novo.")}
          />
        )}
      </View>
      {review.length > 0 && (
        <View style={s.card}>
          <Text style={s.tag}>REVER METAS?</Text>
          <Text style={s.text}>
            Nas últimas duas semanas, o que você registrou ficou distante {review.length === 1 ? "desta meta" : "destas metas"}:
          </Text>
          {review.map(({ key, mean, goal }) => (
            <Text key={key} style={s.text}>
              {macros[key].label}: média de {show(mean, key)} · meta {show(goal, key)}
            </Text>
          ))}
          <Text style={s.muted}>
            O app não sabe qual dos números faz sentido para você. Um nutricionista pode ajudar a decidir.
          </Text>
          <Btn t="Editar minhas metas" label="Editar minhas metas depois de comparar" go={editGoals} />
          <Btn
            t="Deixar como está"
            go={() => answer({ until: shiftDay(today, SNOOZE_DAYS) }, "Metas mantidas. O aviso fica oculto por 4 semanas.")}
          />
          <Btn
            t="Não mostrar mais"
            label="Não mostrar mais o aviso de rever metas"
            go={() => answer({ off: true }, "Aviso desligado. Dá para ligar de novo em Minha semana alimentar.")}
          />
        </View>
      )}
    </>
  );
}
