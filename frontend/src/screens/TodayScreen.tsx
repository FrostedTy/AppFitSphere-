import React, { useEffect, useRef, useState } from "react";
import { AppState, ScrollView, Text, View } from "react-native";
import { careNote } from "../components/CheckIn";
import { Btn, s } from "../components/PlanEditor";
import { colors as c } from "../theme";
import { refreshHistory, savedHistory } from "../services/history";
import type { TrainingService } from "../services/training";
import { combine } from "../utils/analysis";
import type { Cache } from "../utils/execution";
import { dayOf } from "../utils/meals";
import type { Plan } from "../utils/plans";
import type { Screen } from "../utils/navigation";
import { todaySections, type Part } from "../utils/today";
import { unsent } from "../utils/unsent";

const links: Record<Part, { screen: Screen; label: string }> = {
  workout: { screen: "workouts", label: "Abrir treinos" },
  sleep: { screen: "sleep", label: "Abrir sono" },
  checkIn: { screen: "checkin", label: "Abrir check-in" },
  meals: { screen: "nutrition", label: "Abrir refeições no diário" },
  water: { screen: "nutrition", label: "Abrir água no diário" },
};
function activePlan(db: TrainingService) {
  const last = db.read<{ plan: Plan | null }>("launch-plan");
  if (last) return last.plan;
  const cache = db.read<Cache>("cache");
  return cache ? (cache.plans.find((p) => p.active && !p.archivedAt) ?? null) : undefined;
}

export function TodayScreen({
  token,
  db,
  back,
  go,
}: {
  token: string;
  db: TrainingService;
  back: () => void;
  go: (screen: Screen) => void;
}) {
  const [now, tick] = useState(() => new Date()),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const syncing = useRef(false),
    open = useRef(true);
  async function refresh() {
    if (syncing.current) return;
    syncing.current = true;
    lock(true);
    fail("");
    // One of them failing does not hold the others. Workouts are sent too, without waiting for the next attempt.
    const done = await Promise.allSettled([
      db.flush(true),
      db.refreshOpen(),
      refreshHistory(db, token),
      db.sleep.refresh(),
      db.checkIn.refresh(),
      db.meals.refresh(),
    ]);
    syncing.current = false;
    if (!open.current) return;
    if (done.some((x) => x.status === "rejected"))
      fail("Parte dos dados não foi atualizada. Exibindo a cópia deste aparelho.");
    lock(false);
    tick(new Date());
  }
  useEffect(() => {
    open.current = true;
    const update = () => tick(new Date());
    const stop = db.listen(update),
      // Keeps up with midnight while the screen stays open.
      timer = setInterval(update, 30000),
      state = AppState.addEventListener("change", (x) => {
        if (x === "active") update();
      });
    update();
    void refresh();
    return () => {
      open.current = false;
      stop();
      clearInterval(timer);
      state.remove();
    };
  }, [db]);
  const today = dayOf(now),
    history = savedHistory(db),
    sleep = db.sleep.read(),
    checkIn = db.checkIn.read();
  const sections = todaySections(
    {
      sessions: combine(history?.items ?? [], db.list()),
      workoutsKnown: !!history,
      plan: activePlan(db),
      sleep: sleep.rows,
      // Left undefined until the account answers or the person decides on this device.
      sleepKnown: sleep.consent !== undefined,
      checkIn: db.checkIn.on(today),
      checkInKnown: checkIn.consent !== undefined,
      meals: db.meals.onDay(today),
      water: db.meals.waterOn(today),
      diaryKnown: db.meals.known(today),
      goals: db.meals.read().goals,
    },
    now,
  );
  return (
    <View style={s.root}>
      <View style={s.bar}>
        <View style={s.row}>
          <Btn t="‹" label="Voltar" go={back} />
          <View style={s.grow}>
            <Text style={s.tag}>PAINEL DO DIA</Text>
            <Text accessibilityRole="header" style={s.h}>
              {now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
            </Text>
          </View>
          <Btn t={busy ? "Atualizando…" : "Atualizar"} off={busy} go={() => void refresh()} />
        </View>
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: c.red, fontSize: 15 }}>
            {error}
          </Text>
        )}
        {unsent(db) && <Text style={s.muted}>Há registros salvos neste aparelho aguardando envio.</Text>}
      </View>
      <ScrollView contentContainerStyle={s.body}>
        {sections.map((x) => (
          <View key={x.part} style={s.card}>
            <View style={[s.row, { flexWrap: "nowrap", alignItems: "flex-start" }]}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={s.tag}>{x.title.toUpperCase()}</Text>
                <Text style={x.state === "recorded" ? s.h : s.muted}>{x.value}</Text>
              </View>
              <Btn t="Abrir" label={links[x.part].label} go={() => go(links[x.part].screen)} />
            </View>
            {(!!x.details.length || !!x.origin) && (
              <View style={{ gap: 4 }}>
                {x.details.map((line, i) => (
                  <Text key={i} style={s.muted}>
                    {line}
                  </Text>
                ))}
                {!!x.origin && <Text style={[s.muted, { fontSize: 12 }]}>Origem: {x.origin}</Text>}
              </View>
            )}
          </View>
        ))}
        <View style={s.card}>
          <Text style={s.tag}>SOBRE O PAINEL</Text>
          <Text style={s.muted}>
            Ele só reúne o que foi registrado hoje. Não dá nota, não diz se você deve treinar e não muda sua ficha. Tudo é
            opcional.
          </Text>
          <Text style={s.muted}>{careNote}</Text>
        </View>
      </ScrollView>
    </View>
  );
}
