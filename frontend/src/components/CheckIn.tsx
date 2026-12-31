import React, { useState } from "react";
import { Text, View } from "react-native";
import { colors as c } from "../theme";
import { granted } from "../utils/consents";
import { openDays, questionKeys, questions, summary } from "../utils/check-in";
import { showDay } from "../utils/meals";
import type { TrainingService } from "../services/training";
import { Btn, s } from "./PlanEditor";

export const careNote =
  "O Fit Sphere não faz diagnóstico. Se o cansaço, o estresse ou o sono ruim persistirem, procure um profissional de saúde.";

/** Each tap is saved on the device at once, so nothing is lost if the app closes. */
export function CheckInForm({ db, day }: { db: TrainingService; day: string }) {
  const [error, fail] = useState("");
  const row = db.checkIn.on(day);
  return (
    <View style={{ gap: 14 }}>
      <Text style={s.muted}>
        Sobre {showDay(day)}. Tudo é opcional e fica salvo ao tocar. Toque de novo para limpar.
      </Text>
      {questionKeys.map((key) => (
        <View key={key} style={{ gap: 8 }}>
          <Text style={s.text}>{questions[key].ask}</Text>
          <View style={s.row}>
            {questions[key].options.map((name, i) => {
              const on = row?.[key] === i + 1;
              return (
                <Btn
                  key={name}
                  t={name}
                  label={questions[key].label + ": " + name}
                  on={on}
                  go={() => {
                    try {
                      db.checkIn.answer(day, key, on ? null : i + 1);
                      fail("");
                    } catch (e) {
                      fail(e instanceof Error ? e.message : "Não foi possível salvar neste aparelho.");
                    }
                  }}
                />
              );
            })}
          </View>
        </View>
      ))}
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: c.red, fontSize: 15 }}>
          {error}
        </Text>
      )}
    </View>
  );
}

/** Home screen, below today's workout. It never blocks the workout and can be closed until tomorrow. */
export function CheckInCard({ db, open }: { db: TrainingService; open: () => void }) {
  // Keeps the day on screen if midnight passes while the person answers.
  const [day, answer] = useState<string>();
  const [today] = openDays();
  const allowed = granted("check_in", db.checkIn.read().consent),
    row = db.checkIn.on(day ?? today);
  if (!day && db.checkIn.hidden()) return null;
  return (
    <View style={[s.card, { marginTop: 12, marginBottom: 20 }]}>
      <Text style={s.tag}>CHECK-IN DO DIA</Text>
      {allowed && day ? (
        <>
          <CheckInForm db={db} day={day} />
          <Text style={s.muted}>{careNote}</Text>
          <Btn t="Concluir" on go={() => answer(undefined)} />
        </>
      ) : (
        <>
          <Text style={row ? s.text : s.muted}>
            {row ? summary(row) : "Quatro perguntas opcionais: disposição, cansaço, estresse e recuperação."}
          </Text>
          <View style={s.row}>
            <Btn t={row ? "Corrigir" : "Responder"} label={(row ? "Corrigir" : "Responder") + " check-in"} go={allowed ? () => answer(today) : open} />
            <Btn t="Fechar por hoje" go={() => db.checkIn.hide()} />
          </View>
        </>
      )}
    </View>
  );
}
