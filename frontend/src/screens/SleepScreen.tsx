import React, { useEffect, useRef, useState } from "react";
import { BackHandler, ScrollView, Text, View } from "react-native";
import { Btn, Field, s } from "../components/PlanEditor";
import { ConsentCard } from "../components/ConsentCard";
import { colors as c } from "../theme";
import { granted } from "../utils/consents";
import type { TrainingService } from "../services/training";
import {
  conflicts,
  hours,
  isLong,
  lasted,
  minutes,
  qualities,
  sleepDays,
  sleepDraft,
  sleepOf,
  wokeDay,
  type Sleep,
  type SleepDraft,
  type SleepRow,
} from "../utils/sleep";

const show = (day: string) => day.split("-").reverse().join("/");
const details = (x: SleepRow, alone: boolean) =>
  [
    !alone && lasted(minutes(x)),
    x.awakeMinutes !== null && lasted(x.awakeMinutes) + " acordado",
    x.quality !== null && "Qualidade: " + qualities[x.quality - 1]?.toLowerCase(),
    x.source === "MANUAL" ? "Informado por você" : "Outra origem",
  ]
    .filter(Boolean)
    .join(" · ");
type Form = { row?: SleepRow; draft: SleepDraft; first: string };
const formOf = (row?: SleepRow): Form => {
  const draft = sleepDraft(row);
  return { row, draft, first: JSON.stringify(draft) };
};

export function SleepScreen({
  db,
  back,
  checkIn,
  history,
}: {
  db: TrainingService;
  back: () => void;
  checkIn: () => void;
  history: () => void;
}) {
  const [book, set] = useState(() => db.sleep.read()),
    [form, edit] = useState<Form>(),
    [ask, confirm] = useState<string>(),
    [error, fail] = useState(""),
    [busy, lock] = useState(false),
    [limit, more] = useState(14);
  const scroll = useRef<ScrollView>(null),
    syncing = useRef(false);
  const allowed = granted("sleep", book.consent);
  async function refresh() {
    if (syncing.current) return;
    syncing.current = true;
    lock(true);
    fail("");
    try {
      await db.sleep.refresh();
    } catch {
      fail("Atualização indisponível. Exibindo a cópia deste aparelho.");
    } finally {
      syncing.current = false;
      lock(false);
    }
  }
  useEffect(() => {
    const stop = db.listen(() => set(db.sleep.read()));
    void refresh();
    return stop;
  }, [db]);
  const top = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const dirty = !!form && JSON.stringify(form.draft) !== form.first;
  function leave() {
    if (dirty) {
      confirm("exit");
      top();
    } else if (form) edit(undefined);
    else back();
  }
  const latest = useRef(leave);
  latest.current = leave;
  useEffect(() => {
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      latest.current();
      return true;
    });
    return () => handler.remove();
  }, []);
  function open(row?: SleepRow) {
    edit(formOf(row));
    confirm(undefined);
    fail("");
    top();
  }
  function change(part: Partial<SleepDraft>) {
    if (form) edit({ ...form, draft: { ...form.draft, ...part } });
    if (ask === "long") confirm(undefined);
  }
  function apply(run: () => void) {
    try {
      run();
      confirm(undefined);
      fail("");
      return true;
    } catch (e) {
      fail(e instanceof Error ? e.message : "Não foi possível salvar neste aparelho.");
      top();
      return false;
    }
  }
  function save() {
    if (!form) return;
    let value: Sleep | undefined;
    if (!apply(() => (value = sleepOf(form.draft, form.row))) || !value) return;
    if (isLong(value) && ask !== "long") return confirm("long");
    if (apply(() => db.sleep.record(value!, form.row?.id))) {
      edit(undefined);
      top();
    }
  }
  let preview = "";
  if (form)
    try {
      const x = sleepOf(form.draft, form.row);
      preview = lasted(minutes(x)) + " de sono, das " + hours(x) + ".";
    } catch {
      // Still being typed. Problems are shown when saving.
    }
  const days = sleepDays(book.rows),
    clashes = conflicts(book.rows);
  return (
    <View style={s.root}>
      <View style={s.bar}>
        <View style={s.row}>
          <Btn t="‹" label="Voltar" go={leave} />
          <View style={s.grow}>
            <Text style={s.tag}>FIT SPHERE / RECUPERAÇÃO</Text>
            <Text style={s.h}>{form ? (form.row ? "Corrigir registro" : "Novo registro") : "Sono"}</Text>
          </View>
          {!form && <Btn t={busy ? "Atualizando…" : "Atualizar"} off={busy} go={() => void refresh()} />}
        </View>
        {!form && (
          <View style={s.row}>
            <Btn t="Sono" on go={() => {}} />
            <Btn t="Check-in" go={checkIn} />
            <Btn t="Histórico" go={history} />
          </View>
        )}
        {ask === "exit" && (
          <>
            <Text style={s.text}>Descartar o que você preencheu?</Text>
            <View style={s.row}>
              <Btn
                t="Descartar"
                danger
                go={() => {
                  edit(undefined);
                  confirm(undefined);
                  fail("");
                }}
              />
              <Btn t="Continuar" go={() => confirm(undefined)} />
            </View>
          </>
        )}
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
      <ScrollView ref={scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {!allowed && (
          <ConsentCard
            purpose="sleep"
            go={() => apply(db.sleep.accept)}
            note={
              book.rows.length
                ? "Sem autorizar, você ainda pode ver e excluir os registros já salvos."
                : "Sem autorizar, o resto do app continua funcionando normalmente."
            }
          />
        )}
        {allowed && form && (
          <View style={s.card}>
            <Field
              label="Dia em que você acordou · DD/MM/AAAA"
              value={form.draft.date}
              max={10}
              change={(date) => change({ date })}
            />
            <View style={s.row}>
              <Field label="Dormiu às · 23:00" num max={5} value={form.draft.slept} change={(slept) => change({ slept })} />
              <Field label="Acordou às · 07:00" num max={5} value={form.draft.woke} change={(woke) => change({ woke })} />
            </View>
            <View style={s.row}>
              <Field
                label="Tempo acordado no meio, em minutos (opcional)"
                num
                max={4}
                value={form.draft.awake}
                change={(awake) => change({ awake })}
              />
            </View>
            <Text style={s.muted}>Qualidade do sono (opcional)</Text>
            <View style={s.row}>
              {qualities.map((name, i) => (
                <Btn
                  key={name}
                  t={name}
                  on={form.draft.quality === i + 1}
                  go={() => change({ quality: form.draft.quality === i + 1 ? null : i + 1 })}
                />
              ))}
            </View>
            {!!preview && (
              <Text accessibilityLiveRegion="polite" style={s.text}>
                {preview}
              </Text>
            )}
            {ask === "long" && (
              <Text accessibilityRole="alert" style={{ color: c.orange, fontSize: 15 }}>
                São mais de 16 horas seguidas. Se estiver certo, toque em salvar de novo.
              </Text>
            )}
            <Btn t={ask === "long" ? "Está certo, salvar" : "Salvar"} on go={save} />
            <Btn t="Cancelar" go={leave} />
            <Text style={s.muted}>Registre cochilos separadamente. Eles somam no mesmo dia.</Text>
          </View>
        )}
        {allowed && !form && <Btn t="Registrar sono" on go={() => open()} />}
        {!form && (
          <>
            {clashes.map(([a, b]) => (
              <View style={s.card} key={a.id + b.id}>
                <Text style={{ color: c.orange, fontSize: 15 }}>
                  Dois registros se sobrepõem. O total do dia aparece depois que você escolher um deles.
                </Text>
                {[[a, b] as const, [b, a] as const].map(([keep, drop]) => (
                  <Btn
                    key={keep.id}
                    t={"Manter " + hours(keep) + " de " + show(wokeDay(keep)) + " e excluir o outro"}
                    go={() => apply(() => db.sleep.remove(drop.id))}
                  />
                ))}
              </View>
            ))}
            {(allowed || !!book.rows.length) &&
              days.slice(0, limit).map(({ day, rows, total }) =>
                !rows.length ? (
                  <Text key={day} style={s.muted}>
                    {show(day)} · Não registrado
                  </Text>
                ) : (
                <View style={s.card} key={day}>
                  <Text style={s.tag}>{show(day)}</Text>
                  {total !== null && <Text style={s.h}>{lasted(total)}</Text>}
                  {rows.map((row) => (
                    <View key={row.id} style={{ gap: 8 }}>
                      <Text style={s.text}>{hours(row)}</Text>
                      <Text style={s.muted}>
                        {details(row, total !== null && rows.length === 1)}
                        {book.queue.some((j) => j.op.id === row.id) ? " · Envio pendente" : ""}
                      </Text>
                      {ask === row.id ? (
                        <>
                          <Text style={s.text}>Excluir este registro do aparelho e da sua conta?</Text>
                          <View style={s.row}>
                            <Btn t="Confirmar exclusão" danger go={() => apply(() => db.sleep.remove(row.id))} />
                            <Btn t="Cancelar" go={() => confirm(undefined)} />
                          </View>
                        </>
                      ) : (
                        <View style={s.row}>
                          {allowed && (
                            <Btn t="Corrigir" label={"Corrigir registro de " + show(day)} go={() => open(row)} />
                          )}
                          <Btn t="Excluir" label={"Excluir registro de " + show(day)} danger go={() => confirm(row.id)} />
                        </View>
                      )}
                    </View>
                  ))}
                </View>
                ),
              )}
            {days.length > limit && <Btn t="Ver anteriores" go={() => more(limit + 14)} />}
          </>
        )}
        <View style={s.card}>
          <Text style={s.tag}>SOBRE O SONO</Text>
          <Text style={s.muted}>
            A duração é uma estimativa, calculada com o que você informou. Para adultos de 18 a 60 anos, a Academia
            Americana de Medicina do Sono recomenda 7 horas ou mais, mas a necessidade varia de pessoa para pessoa.
          </Text>
          <Text style={s.muted}>
            O Fit Sphere não faz diagnóstico. Se o sono ruim persistir, procure um profissional de saúde.
          </Text>
        </View>
        {allowed && !form && (
          <View style={s.card}>
            <Text style={s.tag}>SUA AUTORIZAÇÃO</Text>
            <Text style={s.muted}>
              Dada em {new Date(book.consent!.at).toLocaleString("pt-BR")}. O sono fica no aparelho e na sua conta e não
              vai para a IA.
            </Text>
            {ask === "revoke" ? (
              <>
                <Text style={s.text}>O app deixa de aceitar novos registros. O que fazer com os já salvos?</Text>
                <Btn t="Retirar e apagar registros" danger go={() => apply(() => db.sleep.revoke(true))} />
                <Btn t="Retirar e manter registros" go={() => apply(() => db.sleep.revoke(false))} />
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
