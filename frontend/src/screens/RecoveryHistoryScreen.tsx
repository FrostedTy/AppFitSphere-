import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { careNote } from "../components/CheckIn";
import { Btn, s } from "../components/PlanEditor";
import { colors as c } from "../theme";
import { refreshHistory, savedHistory } from "../services/history";
import type { TrainingService } from "../services/training";
import { combine } from "../utils/analysis";
import { questions } from "../utils/check-in";
import { countLabel } from "../utils/launch";
import { dayOf, showDay } from "../utils/meals";
import {
  average,
  closest,
  groupDays,
  historyDays,
  isFew,
  measures,
  spans,
  type HistoryDay,
  type Measure,
} from "../utils/recovery-history";
import { lasted } from "../utils/sleep";

const nameOf = (m: Measure) => (m === "sleep" ? "Sono" : questions[m].label);
const said = (m: Measure, value: number) => (m === "sleep" ? lasted(Math.round(value)) : closest(m, value));
const mean = (m: Measure, value: number) => (m === "sleep" ? said(m, value) : "próxima de “" + said(m, value) + "”");
const trained = (days: HistoryDay[]) => days.reduce((n, x) => n + x.workouts.length, 0);

/** What is known about one measure in the chosen day or week. */
function reading(m: Measure, days: HistoryDay[]) {
  const { count, value } = average(days, m);
  if (days.length === 1) {
    if (m === "sleep" && days[0].doubtful) return "dois registros se sobrepõem";
    return value === null ? "não registrado" : said(m, value);
  }
  return value === null
    ? "não registrado"
    : "média " + mean(m, value) + " · " + count + " de " + countLabel(days.length, "dia", "dias");
}

/** One bar per day or week. A missing record leaves the space empty. */
function Lane({ values, max, chosen, pick }: { values: (number | null)[]; max: number; chosen: number; pick: (i: number) => void }) {
  return (
    // Screen readers use the text and the previous and next buttons instead of dozens of small targets.
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden style={{ flexDirection: "row" }}>
      {values.map((value, i) => (
        <Pressable
          key={i}
          focusable={false}
          onPress={() => pick(i)}
          style={{
            flex: 1,
            height: 56,
            justifyContent: "flex-end",
            paddingHorizontal: values.length > 14 ? 1 : 3,
            backgroundColor: i === chosen ? c.raised : undefined,
            borderBottomWidth: 1,
            borderColor: c.border,
          }}
        >
          {!!value && (
            <View
              style={{
                height: Math.max(4, (50 * value) / max),
                borderTopLeftRadius: 3,
                borderTopRightRadius: 3,
                backgroundColor: i === chosen ? c.green : "#699253",
              }}
            />
          )}
        </Pressable>
      ))}
    </View>
  );
}

export function RecoveryHistoryScreen({
  token,
  db,
  back,
  sleep,
  checkIn,
}: {
  token: string;
  db: TrainingService;
  back: () => void;
  sleep: () => void;
  checkIn: () => void;
}) {
  const [rev, redraw] = useState(0),
    [span, setSpan] = useState<number>(30),
    [picked, pick] = useState<number>(),
    [error, fail] = useState(""),
    [busy, lock] = useState(false);
  const syncing = useRef(false),
    open = useRef(true);
  async function refresh() {
    if (syncing.current) return;
    syncing.current = true;
    lock(true);
    fail("");
    // One of them failing does not hold the others.
    const done = await Promise.allSettled([db.sleep.refresh(), db.checkIn.refresh(), refreshHistory(db, token)]);
    syncing.current = false;
    if (!open.current) return;
    if (done.some((x) => x.status === "rejected")) fail("Atualização indisponível. Exibindo a cópia deste aparelho.");
    lock(false);
    redraw((n) => n + 1);
  }
  useEffect(() => {
    open.current = true;
    const stop = db.listen(() => redraw((n) => n + 1));
    void refresh();
    return () => {
      open.current = false;
      stop();
    };
  }, [db]);
  const today = dayOf(new Date());
  const days = useMemo(
    () =>
      historyDays(
        {
          sleep: db.sleep.read().rows,
          checkIns: db.checkIn.read().rows,
          sessions: combine(savedHistory(db)?.items ?? [], db.list()),
        },
        span,
      ),
    [db, rev, span, today],
  );
  const groups = groupDays(days),
    weekly = span > 31,
    chosen = Math.min(picked ?? groups.length - 1, groups.length - 1),
    group = groups[chosen];
  const label = (x: HistoryDay[]) =>
    x.length === 1 ? showDay(x[0].day) : showDay(x[0].day).slice(0, 5) + " a " + showDay(x[x.length - 1].day);
  const names = group.flatMap((x) => x.workouts);
  const recorded = measures.some((m) => average(days, m).count) || days.some((x) => x.doubtful);
  const sessions = groups.map((x) => trained(x) || null),
    most = Math.max(1, ...sessions.map((x) => x ?? 0));
  const edges = (
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      <Text style={[s.muted, { fontSize: 12 }]}>{showDay(days[0].day).slice(0, 5)}</Text>
      <Text style={[s.muted, { fontSize: 12 }]}>Hoje</Text>
    </View>
  );
  return (
    <View style={s.root}>
      <View style={s.bar}>
        <View style={s.row}>
          <Btn t="‹" label="Voltar" go={back} />
          <View style={s.grow}>
            <Text style={s.tag}>FIT SPHERE / RECUPERAÇÃO</Text>
            <Text style={s.h}>Histórico</Text>
          </View>
          <Btn t={busy ? "Atualizando…" : "Atualizar"} off={busy} go={() => void refresh()} />
        </View>
        <View style={s.row}>
          <Btn t="Sono" go={sleep} />
          <Btn t="Check-in" go={checkIn} />
          <Btn t="Histórico" on go={() => {}} />
        </View>
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: c.red, fontSize: 15 }}>
            {error}
          </Text>
        )}
      </View>
      <ScrollView contentContainerStyle={s.body}>
        <View style={s.row}>
          {spans.map((n) => (
            <Btn
              key={n}
              t={n + " dias"}
              on={span === n}
              go={() => {
                setSpan(n);
                pick(undefined);
              }}
            />
          ))}
        </View>
        {!recorded && (
          <View style={s.card}>
            <Text style={s.text}>Ainda não há sono nem check-in neste período.</Text>
            <Text style={s.muted}>O que você registrar nas outras abas aparece aqui, ao lado dos treinos.</Text>
          </View>
        )}
        <View style={s.card}>
          <View style={s.row}>
            <Btn
              t="‹"
              label={weekly ? "Semana anterior" : "Dia anterior"}
              off={!chosen}
              go={() => pick(chosen - 1)}
            />
            <View style={s.grow}>
              <Text accessibilityLiveRegion="polite" style={[s.text, { textAlign: "center" }]}>
                {label(group)}
              </Text>
            </View>
            <Btn
              t="›"
              label={weekly ? "Próxima semana" : "Próximo dia"}
              off={chosen === groups.length - 1}
              go={() => pick(chosen + 1)}
            />
          </View>
          <View style={{ gap: 4 }}>
            <Text style={s.muted}>
              Treinos: {!names.length ? "nenhum registrado" : weekly ? names.length : names.join(", ")}
            </Text>
            {measures.map((m) => (
              <Text key={m} style={s.muted}>
                {nameOf(m)}: {reading(m, group)}
              </Text>
            ))}
          </View>
        </View>
        <View style={s.card}>
          <Text style={s.tag}>{weekly ? "SEMANA A SEMANA" : "DIA A DIA"}</Text>
          <Text style={s.muted}>
            Toque em uma barra para ver {weekly ? "a semana" : "o dia"}. Espaço vazio quer dizer sem registro.
          </Text>
          <View style={{ gap: 4 }}>
            <Text style={s.text}>Treinos</Text>
            <Text style={s.muted}>
              {countLabel(trained(days), "treino", "treinos")} em {span} dias
            </Text>
            <Lane values={sessions} max={most} chosen={chosen} pick={pick} />
            {edges}
            <Text style={s.muted}>
              {label(group)}: {names.length ? countLabel(names.length, "treino", "treinos") : "nenhum treino registrado"}
            </Text>
          </View>
          {measures.map((m) => {
            const all = average(days, m),
              values = groups.map((x) => average(x, m).value),
              top = m === "sleep" ? Math.ceil(Math.max(60, ...values.map((x) => x ?? 0)) / 60) * 60 : 5;
            return (
              <View key={m} style={{ gap: 4 }}>
                <Text style={s.text}>{nameOf(m)}</Text>
                {all.value === null ? (
                  <Text style={s.muted}>Sem registros neste período.</Text>
                ) : (
                  <>
                    <Text style={s.muted}>
                      Média {mean(m, all.value)} · {all.count} de {span} dias registrados
                      {isFew(all.count, span) ? ". Ainda são poucos para ver uma tendência." : ""}
                    </Text>
                    <Lane values={values} max={top} chosen={chosen} pick={pick} />
                    {edges}
                    <Text style={s.muted}>
                      {label(group)}: {reading(m, group)}
                    </Text>
                    <Text style={[s.muted, { fontSize: 12 }]}>
                      {m === "sleep"
                        ? "Barra cheia: " + lasted(top)
                        : "Barra baixa: " +
                          questions[m].options[0].toLowerCase() +
                          " · Barra cheia: " +
                          questions[m].options[4].toLowerCase()}
                    </Text>
                  </>
                )}
              </View>
            );
          })}
        </View>
        <View style={s.card}>
          <Text style={s.tag}>COMO LER</Text>
          <Text style={s.muted}>
            As médias usam só os dias registrados{weekly ? ", e cada barra é a média da semana" : ""}. O sono conta no dia em
            que você acordou. As respostas são palavras, por isso a média mostra a mais próxima.
          </Text>
          <Text style={s.muted}>
            Duas coisas no mesmo período não provam que uma causou a outra. O histórico não dá nota e não muda seu treino.
          </Text>
          <Text style={s.muted}>{careNote}</Text>
        </View>
      </ScrollView>
    </View>
  );
}
