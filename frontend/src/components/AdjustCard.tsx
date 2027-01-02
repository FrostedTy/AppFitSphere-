import React, { useCallback, useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { adjustmentSender, readAdjustment } from "../services/adjustment";
import { decideOnline } from "../services/consents";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { editedGoal, intents, PAUSE_DAYS, type Answer, type Choice, type Intent } from "../utils/adjust";
import { dayOf, shiftDay, showDay } from "../utils/meals";
import { ConsentCard } from "./ConsentCard";
import { Btn, Field, s } from "./PlanEditor";

const store = "calories-choice";
const number = (n: number) => new Intl.NumberFormat("pt-BR").format(n);
const warning = { color: c.orange, fontSize: 15, lineHeight: 21 };

/** Calorie goal by the weight trend. Hidden unless the server offers it, and it never suggests eating less. */
export function AdjustCard({ db, token, today }: { db: TrainingService; token: string; today: string }) {
  const [open, show] = useState(false),
    [answer, setAnswer] = useState<Answer | null>(null),
    [busy, work] = useState(false),
    [waiting, wait] = useState(false),
    [confirmed, confirm] = useState(false),
    [leaving, leave] = useState(false),
    [typed, type] = useState(""),
    [error, fail] = useState(""),
    [message, say] = useState("");
  const here = useRef(true),
    sender = useRef<ReturnType<typeof adjustmentSender> | null>(null);
  sender.current ??= adjustmentSender(db.owner, token);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  const choice = db.read<Choice>(store) ?? {};

  const load = useCallback(async () => {
    const intent = db.read<Choice>(store)?.intent;
    // What is still only in this device would leave the comparison wrong.
    await db.sendAll();
    const pending = db.meals.read().queue.length + db.body.read().queue.length > 0;
    const next = await readAdjustment(token, pending ? undefined : intent);
    if (!here.current) return;
    wait(pending);
    setAnswer(next);
    type(next.review?.suggested ? String(next.review.suggested) : "");
  }, [db, token]);
  const run = async (action: () => Promise<unknown>, done = "") => {
    work(true);
    fail("");
    say("");
    try {
      await action();
      if (here.current) say(done);
    } catch (e) {
      if (here.current) fail(e instanceof Error ? e.message : "Não foi possível concluir. Tente de novo.");
    } finally {
      if (here.current) work(false);
    }
  };
  // The change is already on the server. Failing to read again must not look like a failure.
  const settle = async () => {
    await db.meals.refresh(today).catch(() => {});
    await load().catch(() => here.current && setAnswer(null));
  };
  const keep = (next: Choice) => db.write(store, next);

  // Absent in servers that do not offer it.
  if (!db.meals.read().adjust) return null;
  if (!open)
    return (
      <Btn
        t="Ajuste de calorias pelo peso"
        go={() => {
          show(true);
          void run(load);
        }}
      />
    );

  const review = answer?.status === "ready" && !waiting ? answer.review : null,
    paused = !!review?.suggested && !!choice.until && today < choice.until;
  return (
    <View style={{ gap: 12 }}>
      <View style={s.card}>
        <Text style={s.tag}>AJUSTE DE CALORIAS PELO PESO</Text>
        <Text style={s.muted}>
          Opcional e aproximado. Compara duas semanas do seu peso com a sua meta. O app não sugere reduzir calorias e não
          muda a meta sem você confirmar.
        </Text>
        {busy && <Text style={s.muted}>Aguarde…</Text>}
        {!!message && <Text style={{ color: c.green, fontSize: 14 }}>{message}</Text>}
        {!!error && (
          <Text accessibilityLiveRegion="assertive" style={{ color: c.red, fontSize: 14 }}>
            {error}
          </Text>
        )}
        {!busy && !answer && <Btn t="Tentar novamente" go={() => void run(load)} />}
        {answer?.status === "unavailable" && <Text style={s.text}>As sugestões estão desligadas no momento.</Text>}
        {answer?.status === "body" && (
          <Text style={s.text}>
            Você retirou a autorização das medidas corporais, por isso o peso não é usado. Para continuar, autorize de novo
            em Fit Sphere Body.
          </Text>
        )}
        {answer?.status === "ready" && (
          <>
            <Text style={s.h}>Qual é a sua intenção?</Text>
            <View style={s.row}>
              {(Object.keys(intents) as Intent[]).map((k) => (
                <Btn
                  key={k}
                  t={intents[k]}
                  on={choice.intent === k}
                  off={busy}
                  go={() =>
                    void run(async () => {
                      keep({ intent: k });
                      await load();
                    })
                  }
                />
              ))}
            </View>
            {waiting && (
              <Text style={warning}>
                Há registros neste aparelho aguardando envio. Conecte-se e toque em Atualizar para comparar com tudo.
              </Text>
            )}
            {review?.lines.map((x, i) => (
              <Text key={x} style={review.alert && i === 1 ? warning : s.text}>
                {x}
              </Text>
            ))}
            {!!review?.suggested && !!review.goal && paused && (
              <>
                <Text style={s.muted}>Você deixou para depois. A sugestão volta em {showDay(choice.until!)}.</Text>
                <Btn t="Ver opções agora" go={() => run(async () => keep({ intent: choice.intent }))} />
              </>
            )}
            {!!review?.suggested && !!review.goal && !paused && (
              <>
                <Field
                  num
                  label="Nova meta de calorias (kcal)"
                  value={typed}
                  max={5}
                  change={(x) => type(x.replace(/\D/g, ""))}
                />
                <Text style={s.muted}>As outras metas não mudam. Depois de salvar, o app espera 14 dias para comparar de novo.</Text>
                <Btn
                  t="Salvar nova meta"
                  on
                  off={busy}
                  go={() =>
                    void run(async () => {
                      const { goal, suggested } = review,
                        calories = editedGoal(typed, goal!);
                      await sender.current!({
                        action: "accept", intent: choice.intent!, before: goal!, suggested: suggested!, calories,
                      }).catch(async (e) => {
                        if ((e as { status?: number }).status === 409) await load().catch(() => {});
                        throw e;
                      });
                      await settle();
                    }, "Meta nova salva.")
                  }
                />
                <Btn
                  t="Agora não"
                  label="Agora não, manter a meta atual"
                  off={busy}
                  go={() =>
                    void run(
                      async () => keep({ intent: choice.intent, until: shiftDay(today, PAUSE_DAYS) }),
                      "Meta mantida.",
                    )
                  }
                />
              </>
            )}
            <Btn t="Atualizar" label="Atualizar a comparação" off={busy} go={() => void run(load)} />
          </>
        )}
        {!!answer?.history.length && (
          <View style={{ gap: 8, borderTopWidth: 1, borderColor: c.border, paddingTop: 12 }}>
            <Text style={s.h}>Ajustes salvos</Text>
            {answer.history.map((x) => (
              <Text key={x.id} style={s.muted}>
                {showDay(dayOf(x.createdAt))}: de {number(x.before)} para {number(x.after)} kcal
                {x.undoneAt ? " · desfeito" : ""}
              </Text>
            ))}
            {!!answer.undo && (
              <Btn
                t="Desfazer último ajuste"
                off={busy}
                go={() =>
                  void run(async () => {
                    await sender.current!({ action: "undo", id: answer.undo! });
                    await settle();
                  }, "A meta voltou ao valor anterior.")
                }
              />
            )}
          </View>
        )}
        {(answer?.consented || !!answer?.history.length) &&
          (leaving ? (
            <>
              <Text style={s.text}>
                {answer.consented ? "As sugestões param na hora. " : ""}Sua meta atual continua como está. O que fazer com o
                histórico dos ajustes?
              </Text>
              {[true, false].map(
                (erase) =>
                  (erase || answer.consented) && (
                    <Btn
                      key={String(erase)}
                      t={!answer.consented ? "Apagar histórico" : erase ? "Retirar e apagar histórico" : "Retirar e manter histórico"}
                      danger={erase}
                      off={busy}
                      go={() =>
                        void run(async () => {
                          await decideOnline("calories", false, db.owner, token, erase);
                          keep({});
                          leave(false);
                          confirm(false);
                          await settle();
                        }, erase ? "Histórico apagado." : "Autorização retirada.")
                      }
                    />
                  ),
              )}
              <Btn t="Cancelar" label="Cancelar e manter como está" go={() => leave(false)} />
            </>
          ) : (
            <Btn
              t={answer.consented ? "Retirar autorização" : "Apagar histórico dos ajustes"}
              label={answer.consented ? "Retirar autorização do ajuste de calorias" : undefined}
              go={() => leave(true)}
            />
          ))}
        <Btn
          t="Fechar"
          label="Fechar o ajuste de calorias"
          go={() => {
            show(false);
            leave(false);
            confirm(false);
            say("");
            fail("");
          }}
        />
      </View>
      {answer?.status === "consent" && (
        <>
          <ConsentCard
            purpose="calories"
            off={busy || !confirmed}
            go={() =>
              void run(async () => {
                await decideOnline("calories", true, db.owner, token);
                await load();
              }, "Autorização salva.")
            }
          >
            <Btn
              t={confirmed ? "✓ Nada da lista se aplica a mim" : "Nada da lista se aplica a mim"}
              on={confirmed}
              go={() => confirm(!confirmed)}
            />
          </ConsentCard>
          <Text style={s.muted}>
            Se algo da lista se aplica a você, não use esta função. O app não pergunta nem guarda qual item. O resto do app
            continua igual, e um nutricionista ou médico pode orientar você.
          </Text>
        </>
      )}
    </View>
  );
}
