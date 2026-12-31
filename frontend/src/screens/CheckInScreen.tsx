import React, { useEffect, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { careNote, CheckInForm } from "../components/CheckIn";
import { ConsentCard } from "../components/ConsentCard";
import { Btn, s } from "../components/PlanEditor";
import { colors as c } from "../theme";
import { granted } from "../utils/consents";
import { checkInDays, openDays, summary } from "../utils/check-in";
import { showDay } from "../utils/meals";
import type { TrainingService } from "../services/training";

export function CheckInScreen({
  db,
  back,
  sleep,
  history,
}: {
  db: TrainingService;
  back: () => void;
  sleep: () => void;
  history: () => void;
}) {
  const [, redraw] = useState(0),
    [picked, pick] = useState<string>(),
    [ask, confirm] = useState<string>(),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [limit, more] = useState(14);
  const scroll = useRef<ScrollView>(null),
    syncing = useRef(false);
  const book = db.checkIn.read(),
    allowed = granted("check_in", book.consent),
    [today, yesterday] = openDays(),
    day = picked ?? today;
  async function refresh() {
    if (syncing.current) return;
    syncing.current = true;
    lock(true);
    fail("");
    try {
      await db.checkIn.refresh();
    } catch {
      fail("Atualização indisponível. Exibindo a cópia deste aparelho.");
    } finally {
      syncing.current = false;
      lock(false);
    }
  }
  useEffect(() => {
    const stop = db.listen(() => redraw((n) => n + 1));
    void refresh();
    return stop;
  }, [db]);
  function apply(run: () => void) {
    try {
      run();
      confirm(undefined);
      fail("");
    } catch {
      fail("Não foi possível salvar neste aparelho. Confira o espaço disponível.");
      scroll.current?.scrollTo({ y: 0, animated: false });
    }
  }
  const days = checkInDays(book.rows);
  return (
    <View style={s.root}>
      <View style={s.bar}>
        <View style={s.row}>
          <Btn t="‹" label="Voltar" go={back} />
          <View style={s.grow}>
            <Text style={s.tag}>FIT SPHERE / RECUPERAÇÃO</Text>
            <Text style={s.h}>Check-in do dia</Text>
          </View>
          <Btn t={busy ? "Atualizando…" : "Atualizar"} off={busy} go={() => void refresh()} />
        </View>
        <View style={s.row}>
          <Btn t="Sono" go={sleep} />
          <Btn t="Check-in" on go={() => {}} />
          <Btn t="Histórico" go={history} />
        </View>
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: c.red, fontSize: 15 }}>
            {error}
          </Text>
        )}
        {!!book.queue.length && (
          <Text style={s.muted}>
            Salvo neste aparelho. {book.queue.length === 1 ? "1 alteração aguarda" : book.queue.length + " alterações aguardam"}{" "}
            {book.refused ? "sua autorização" : "envio"}.
          </Text>
        )}
      </View>
      <ScrollView ref={scroll} contentContainerStyle={s.body}>
        {allowed ? (
          <View style={s.card}>
            <View style={s.row}>
              <Btn t="Hoje" on={day === today} go={() => pick(today)} />
              <Btn t="Ontem" on={day === yesterday} go={() => pick(yesterday)} />
            </View>
            <CheckInForm key={day} db={db} day={day} />
          </View>
        ) : (
          <ConsentCard
            purpose="check_in"
            go={() => apply(db.checkIn.accept)}
            note={
              book.rows.length
                ? "Sem autorizar, você ainda pode ver e excluir os check-ins já salvos."
                : "Sem autorizar, o resto do app continua funcionando normalmente."
            }
          />
        )}
        <View style={s.card}>
          <Text style={s.tag}>SOBRE O CHECK-IN</Text>
          <Text style={s.muted}>
            As perguntas são do Fit Sphere e servem só para você acompanhar como se sente. Elas não geram nota e não
            mudam seu treino.
          </Text>
          <Text style={s.muted}>{careNote}</Text>
        </View>
        {(allowed || !!book.rows.length) && (
          <>
            <Text style={s.tag}>DIAS REGISTRADOS</Text>
            {days.slice(0, limit).map(({ day: date, row }) =>
              !row ? (
                <Text key={date} style={s.muted}>
                  {showDay(date)} · Não registrado
                </Text>
              ) : (
                <View style={s.card} key={date}>
                  <Text style={s.tag}>{showDay(date)}</Text>
                  <Text style={s.text}>{summary(row)}</Text>
                  {book.queue.some((j) => j.op.id === row.id) && <Text style={s.muted}>Envio pendente</Text>}
                  {ask === date ? (
                    <>
                      <Text style={s.text}>Excluir este check-in do aparelho e da sua conta?</Text>
                      <View style={s.row}>
                        <Btn t="Confirmar exclusão" danger go={() => apply(() => db.checkIn.remove(date))} />
                        <Btn t="Cancelar" go={() => confirm(undefined)} />
                      </View>
                    </>
                  ) : (
                    <Btn t="Excluir" label={"Excluir check-in de " + showDay(date)} danger go={() => confirm(date)} />
                  )}
                </View>
              ),
            )}
            {days.length > limit && <Btn t="Ver anteriores" go={() => more(limit + 14)} />}
          </>
        )}
        {allowed && (
          <View style={s.card}>
            <Text style={s.tag}>SUA AUTORIZAÇÃO</Text>
            <Text style={s.muted}>
              Dada em {new Date(book.consent!.at).toLocaleString("pt-BR")}. As respostas ficam no aparelho e na sua conta e
              não vão para a IA.
            </Text>
            {ask === "revoke" ? (
              <>
                <Text style={s.text}>O app deixa de aceitar novas respostas. O que fazer com as já salvas?</Text>
                <Btn t="Retirar e apagar respostas" danger go={() => apply(() => db.checkIn.revoke(true))} />
                <Btn t="Retirar e manter respostas" go={() => apply(() => db.checkIn.revoke(false))} />
                <Btn t="Cancelar" on go={() => confirm(undefined)} />
              </>
            ) : (
              <Btn t="Retirar autorização" go={() => confirm("revoke")} />
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
