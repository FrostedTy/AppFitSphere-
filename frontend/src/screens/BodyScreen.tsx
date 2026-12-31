import React, { useState, useEffect, useRef } from "react";
import { View, Text, ScrollView, BackHandler } from "react-native";
import { randomUUID } from "expo-crypto";
import { Btn, Field, s } from "../components/PlanEditor";
import { PrivatePhotos } from "../components/PrivatePhotos";
import { ConsentCard } from "../components/ConsentCard";
import { granted } from "../utils/consents";
import { Chart, fmt } from "../components/ProgressChart";
import type { TrainingService } from "../services/training";
import {
  keys,
  localTime,
  measurement,
  measures,
  reading,
  unit,
  type Metric,
} from "../utils/body";
import { delta } from "../utils/analysis";
export function BodyScreen({ db, back }: { db: TrainingService; back: () => void }) {
  const [book, set] = useState(() => db.body.read()),
    [tab, go] = useState("Evolução"),
    [metric, select] = useState<Metric>("weightKg"),
    [busy, lock] = useState(false);
  const [values, fill] = useState<Partial<Record<Metric, string>>>({}),
    [when, date] = useState(() => localTime()),
    [notes, note] = useState(""),
    [error, fail] = useState(""),
    [confirm, ask] = useState<string>();
  const [ids, choose] = useState<string[]>([]),
    [limit, more] = useState(10);
  const allowed = granted("body", book.consent);
  const scroll = useRef<ScrollView>(null),
    syncing = useRef(false);
  const reload = () => set(db.body.read());
  async function refresh() {
    if (syncing.current) return;
    syncing.current = true;
    lock(true);
    fail("");
    try {
      await db.refreshBody();
      reload();
    } catch {
      fail("Atualização indisponível. Exibindo a cópia local.");
    } finally {
      syncing.current = false;
      lock(false);
    }
  }
  useEffect(() => {
    void refresh();
    return db.listen(reload);
  }, [db]);
  function route(t: string) {
    go(t);
    ask(undefined);
    fail("");
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  const dirty = !!notes || Object.values(values).some(Boolean);
  function leave() {
    if (dirty) ask("exit");
    else back();
  }
  useEffect(() => {
    const listener = BackHandler.addEventListener("hardwareBackPress", () => {
      leave();
      return true;
    });
    return () => listener.remove();
  }, [dirty, back]);
  function save() {
    try {
      const row = measurement(randomUUID(), when, values, notes);
      db.body.record({ ...row, action: "add" });
      reload();
      fill({});
      note("");
      select(keys.find((k) => reading(row, k) != null)!);
      choose([]);
      route("Evolução");
      void refresh();
    } catch (e) {
      fail((e as Error).message);
      scroll.current?.scrollTo({ y: 0 });
    }
  }
  function decide(change: () => void) {
    try {
      change();
      reload();
      ask(undefined);
      choose([]);
      scroll.current?.scrollTo({ y: 0, animated: false });
      void refresh();
    } catch {
      fail("Não foi possível salvar neste aparelho. Confira o espaço disponível.");
    }
  }
  const data = book.rows.filter((x) => reading(x, metric) != null).reverse();
  const pair = ids.length === 2 ? data.filter((x) => ids.includes(x.id)) : data;
  const a = pair[0],
    b = pair.at(-1),
    start = a && reading(a, metric),
    end = b && reading(b, metric);
  const change =
    start != null && end != null && a !== b ? { diff: end - start, pct: delta(end, start) } : null;
  return (
    <View style={s.root}>
      <View style={s.bar}>
        <View style={s.row}>
          <Btn t="‹" label="Voltar" go={leave} />
          <View style={s.grow}>
            <Text style={s.tag}>FIT SPHERE / BODY</Text>
            <Text style={s.h}>{tab}</Text>
          </View>
          <Btn t={busy ? "Atualizando…" : "Atualizar"} off={busy} go={() => void refresh()} />
        </View>
        <View style={s.row}>
          {["Evolução", "Medir", "Fotos"].map((t) => (
            <Btn key={t} t={t} on={tab === t} go={() => route(t)} />
          ))}
        </View>
        {confirm === "exit" && (
          <>
            <Text style={s.text}>Descartar as medidas não salvas?</Text>
            <View style={s.row}>
              <Btn
                t="Descartar"
                danger
                go={() => {
                  // The screen stays in memory, so what was typed must be cleared here.
                  fill({});
                  note("");
                  date(localTime());
                  ask(undefined);
                  back();
                }}
              />
              <Btn t="Continuar" go={() => ask(undefined)} />
            </View>
          </>
        )}
        {!!error && (
          <Text accessibilityRole="alert" style={s.text}>
            {error}
          </Text>
        )}
        {!!book.queue.length && (
          <Text style={s.muted}>
            {book.queue.length} alterações salvas neste aparelho aguardam{" "}
            {book.refused ? "sua autorização" : "sincronização"}.
          </Text>
        )}
      </View>
      <ScrollView ref={scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {tab === "Fotos" ? (
          <PrivatePhotos db={db} rows={book.rows} />
        ) : tab === "Medir" && !allowed ? (
          <ConsentCard
            purpose="body"
            go={() => decide(db.body.accept)}
            note="Sem autorizar, você continua usando os treinos normalmente."
          />
        ) : tab === "Medir" ? (
          <>
            <Text style={s.h}>Novo registro</Text>
            <Text style={s.muted}>
              Preencha apenas o que mediu. O horário é local. Registros no mesmo minuto devem ser reunidos.
            </Text>
            <Field label="Data · AAAA-MM-DD HH:MM" value={when} max={16} change={date} />
            <View style={s.row}>
              {keys.map((k) => (
                <Field
                  key={k}
                  label={measures[k] + " (" + unit(k) + ")"}
                  num
                  value={values[k]}
                  max={7}
                  change={(v) => fill({ ...values, [k]: v })}
                />
              ))}
            </View>
            <Field label="Observações opcionais" value={notes} max={500} change={note} />
            <Btn t="Salvar medidas" on off={busy} go={save} />
            <View style={s.card}>
              <Text style={s.tag}>SUA AUTORIZAÇÃO</Text>
              <Text style={s.muted}>
                Dada em {localTime(new Date(book.consent!.at))}. As medidas ficam no aparelho e na sua conta e
                não vão para a IA.
              </Text>
              {confirm === "revoke" ? (
                <>
                  <Text style={s.text}>
                    O app deixa de aceitar novas medidas. O que fazer com as medidas já salvas?
                  </Text>
                  <Btn t="Retirar e apagar medidas" danger go={() => decide(() => db.body.revoke(true))} />
                  <Btn t="Retirar e manter medidas" go={() => decide(() => db.body.revoke(false))} />
                  <Btn t="Cancelar" on go={() => ask(undefined)} />
                </>
              ) : (
                <Btn t="Retirar autorização" go={() => ask("revoke")} />
              )}
            </View>
          </>
        ) : (
          <>
            {!allowed && !!book.rows.length && (
              <ConsentCard
                purpose="body"
                go={() => decide(db.body.accept)}
                note="Sem autorizar, você ainda pode ver e excluir as medidas já salvas."
              />
            )}
            <Text style={s.tag}>MEDIDAS REGISTRADAS</Text>
            <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
              {keys
                .filter((k) => k === metric || book.rows.some((x) => reading(x, k) != null))
                .map((k) => (
                  <Btn
                    key={k}
                    t={measures[k]}
                    on={metric === k}
                    go={() => {
                      select(k);
                      choose([]);
                    }}
                  />
                ))}
            </ScrollView>
            {!data.length ? (
              <Text style={s.muted}>
                Nenhum valor registrado para esta medida. Escolha outra ou toque em Medir.
              </Text>
            ) : (
              <>
                <Chart
                  key={metric + data.length}
                  title={measures[metric] + " · " + unit(metric)}
                  points={data.map((x) => ({
                    date: new Date(x.measuredAt).toLocaleString("pt-BR"),
                    value: reading(x, metric)!,
                  }))}
                />
                <View style={s.card}>
                  <Text style={s.h}>Comparar datas</Text>
                  <Text style={s.muted}>
                    Padrão da primeira à última medição. Selecione duas no histórico para alterar.
                  </Text>
                  {change && b && (
                    <>
                      <Text style={s.text}>
                        {localTime(new Date(a.measuredAt))} → {localTime(new Date(b.measuredAt))}
                      </Text>
                      <Text style={s.title}>
                        {fmt(change.diff)} {unit(metric)}{" "}
                        {change.pct != null ? " · " + fmt(change.pct) + "%" : ""}
                      </Text>
                    </>
                  )}
                  {!!ids.length && <Btn t={"Limpar seleção · " + ids.length + "/2"} go={() => choose([])} />}
                </View>
              </>
            )}
            {book.rows.slice(0, limit).map((row) => (
              <View style={s.card} key={row.id}>
                <Text style={s.tag}>
                  {localTime(new Date(row.measuredAt))} ·{" "}
                  {book.queue.some((q) => q.op.id === row.id) ? "Pendente" : "Sincronizado"}
                </Text>
                <Text style={s.text}>
                  {keys
                    .filter((k) => reading(row, k) != null)
                    .map((k) => measures[k] + " " + fmt(reading(row, k)!) + " " + unit(k))
                    .join(" · ")}
                </Text>
                {!!row.notes && <Text style={s.muted}>{row.notes}</Text>}
                {reading(row, metric) != null && (
                  <Btn
                    t="Comparar esta data"
                    on={ids.includes(row.id)}
                    go={() =>
                      choose(
                        ids.includes(row.id) ? ids.filter((x) => x !== row.id) : [...ids.slice(-1), row.id],
                      )
                    }
                  />
                )}
                {confirm === row.id ? (
                  <>
                    <Text style={s.text}>
                      Excluir todas as medidas desta entrada no aparelho e na conta após sincronizar?
                    </Text>
                    <Btn
                      t="Confirmar exclusão"
                      danger
                      go={() => {
                        try {
                          db.body.record({ action: "remove", id: row.id });
                          reload();
                          ask(undefined);
                          choose([]);
                          void refresh();
                        } catch {
                          fail("Falha ao excluir localmente.");
                        }
                      }}
                    />
                    <Btn t="Cancelar" go={() => ask(undefined)} />
                  </>
                ) : (
                  <Btn t="Excluir registro" danger go={() => ask(row.id)} />
                )}
              </View>
            ))}
            {book.rows.length > limit && <Btn t="Ver anteriores" go={() => more(limit + 10)} />}
          </>
        )}
      </ScrollView>
    </View>
  );
}
