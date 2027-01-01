import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, ScrollView, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { colors as c } from "../theme";
import { apiRequest } from "../services/api";
import type { TrainingService } from "../services/training";
import { days, type Plan } from "../utils/plans";
import {
  chosen,
  minutesOf,
  missingText,
  optionsFor,
  setText,
  swapTo,
  toPlan,
  type Answer,
  type Ready,
  type Swaps,
} from "../utils/suggestion";
import { profileLines, TrainingProfile } from "./TrainingProfile";
import { Btn, s } from "./ui";

export function PlanSuggestion({
  training,
  token,
  close,
  save,
  edit,
}: {
  training: TrainingService;
  token: string;
  close: () => void;
  save: (plan: Plan) => Promise<void>;
  edit: (plan: Plan) => void;
}) {
  const [answer, setAnswer] = useState<Answer>(),
    [shown, show] = useState(false),
    [swaps, setSwaps] = useState<Swaps>({}),
    [open, setOpen] = useState(""),
    [asking, setAsking] = useState(false),
    [leaving, leave] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const scroll = useRef<ScrollView>(null),
    guard = useRef(false),
    alive = useRef(true);
  const top = () => scroll.current?.scrollTo({ y: 0, animated: false });
  async function task(run: () => Promise<void>) {
    if (guard.current) return;
    guard.current = true;
    setBusy(true);
    setError("");
    try {
      await run();
    } catch (e) {
      if (alive.current) {
        setError((e as Error).message);
        top();
      }
    } finally {
      guard.current = false;
      if (alive.current) setBusy(false);
    }
  }
  const load = () =>
    task(async () => {
      setAnswer(undefined);
      show(false);
      setSwaps({});
      setOpen("");
      // The server reads the profile of the account, so answers waiting here must arrive first.
      await training.profile.refresh();
      const book = training.profile.read();
      if (book.conflict) throw Error("Há duas versões do seu perfil. Abra o perfil e escolha qual manter.");
      if (book.queue.length)
        throw Error("Seu perfil ainda não foi enviado. Confira a internet e tente de novo.");
      const next = await apiRequest<Answer>("/api/v1/plans/suggestion", { token });
      if (alive.current) setAnswer(next);
    });
  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
    };
  }, []);

  const profile = training.profile.read().value,
    lines = profileLines(profile);
  const ready = answer?.status === "ready" ? answer : undefined,
    proposal = shown ? ready : undefined,
    changed = Object.keys(swaps).length > 0;
  function back() {
    if (busy) return;
    if (leaving) leave(false);
    else if (proposal && changed) leave(true);
    else if (proposal) {
      show(false);
      top();
    } else close();
  }
  return (
    <Modal visible onRequestClose={back} animationType="slide">
      <SafeAreaProvider>
        <SafeAreaView style={s.root}>
          <View style={s.bar}>
            <View style={s.row}>
              <Btn t="‹" label="Voltar" off={busy && !!answer} go={back} />
              <View style={s.grow}>
                <Text style={s.tag}>FIT SPHERE / SUGESTÃO</Text>
                <Text accessibilityRole="header" style={s.h}>
                  Montar com meu perfil
                </Text>
              </View>
            </View>
            {busy && <ActivityIndicator color={c.green} />}
            {!!error && (
              <Text accessibilityRole="alert" style={{ color: c.red }}>
                {error}
              </Text>
            )}
            {leaving && (
              <View style={s.card}>
                <Text style={s.text}>Sair e perder as trocas que você fez?</Text>
                <View style={s.row}>
                  <Btn t="Continuar aqui" on go={() => leave(false)} />
                  <Btn t="Descartar" danger go={close} />
                </View>
              </View>
            )}
          </View>
          <ScrollView
            ref={scroll}
            contentContainerStyle={s.body}
            pointerEvents={busy || leaving ? "none" : "auto"}
          >
            {!proposal && (
              <>
                <View style={s.card}>
                  <Text style={s.tag}>SEU PERFIL</Text>
                  <Text style={s.text}>{lines.join("\n") || "Nada informado ainda"}</Text>
                  {answer?.status === "incomplete" && (
                    <Text style={{ color: c.red }}>{missingText(answer.missing)}</Text>
                  )}
                  <Btn
                    t={answer?.status === "incomplete" ? "Completar perfil" : "Mudar perfil"}
                    on={answer?.status === "incomplete"}
                    go={() => setAsking(true)}
                  />
                </View>
                {answer?.status === "unavailable" && (
                  <Text style={s.muted}>A sugestão de ficha está desligada no momento.</Text>
                )}
                {answer?.status === "empty" && (
                  <View style={s.card}>
                    <Text style={s.text}>Não sobrou nenhum exercício para sugerir.</Text>
                    <Text style={s.muted}>Revise os equipamentos do perfil e os exercícios bloqueados.</Text>
                  </View>
                )}
                {ready && (
                  <View style={s.card}>
                    <Text style={s.tag}>ANTES DE CONTINUAR</Text>
                    <Text style={s.text}>{ready.notice}</Text>
                    <Text style={s.muted}>
                      O app não pergunta sobre saúde e não guarda nada disso. As regras ainda estão em revisão.
                    </Text>
                    <Btn
                      t="Ver sugestão"
                      on
                      go={() => {
                        show(true);
                        top();
                      }}
                    />
                  </View>
                )}
                {!!error && <Btn t="Tentar de novo" on go={() => void load()} />}
              </>
            )}
            {proposal && (
              <Proposal
                x={proposal}
                swaps={swaps}
                limit={profile.minutes}
                open={open}
                setOpen={setOpen}
                swap={(w, e, id) => {
                  setSwaps(swapTo(proposal, swaps, w, e, id));
                  setOpen("");
                }}
                save={() => void task(() => save(toPlan(proposal, swaps, profile)))}
                edit={() => edit(toPlan(proposal, swaps, profile))}
              />
            )}
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
      {asking && (
        <TrainingProfile
          db={training}
          close={() => {
            setAsking(false);
            void load();
          }}
        />
      )}
    </Modal>
  );
}

function Proposal({
  x,
  swaps,
  limit,
  open,
  setOpen,
  swap,
  save,
  edit,
}: {
  x: Ready;
  swaps: Swaps;
  limit: number | null;
  open: string;
  setOpen: (key: string) => void;
  swap: (w: number, e: number, id: string) => void;
  save: () => void;
  edit: () => void;
}) {
  return (
    <>
      <View style={s.card}>
        <Text style={s.tag}>SUGESTÃO DO APP · EM REVISÃO</Text>
        <Text style={s.h}>{x.draft.name.replace("Sugestão: ", "")}</Text>
        <Text style={s.muted}>
          {x.draft.workouts.map((w) => w.weekdays.map((d) => days[d - 1]).join(", ") + " · " + w.name).join("\n")}
        </Text>
        <Text style={s.text}>{x.draft.notes}</Text>
        <Text style={s.muted}>A carga fica em branco para você preencher.</Text>
      </View>
      <View style={s.card}>
        <Text style={s.tag}>POR QUE ESTA FICHA</Text>
        {x.reasons.map((text) => (
          <Text key={text} style={s.text}>
            • {text}
          </Text>
        ))}
      </View>
      {x.warnings.length > 0 && (
        <View style={s.card}>
          <Text style={s.tag}>AVISOS</Text>
          {x.warnings.map((w) => (
            <Text key={w.code} style={s.text}>
              • {w.text}
            </Text>
          ))}
        </View>
      )}
      {x.draft.workouts.map((w, i) => {
        const minutes = minutesOf(x, swaps, i);
        return (
          <View key={i} style={s.card}>
            <Text style={s.tag}>{w.weekdays.map((d) => days[d - 1]).join(", ").toUpperCase()}</Text>
            <Text accessibilityRole="header" style={s.h}>
              {w.name}
            </Text>
            <Text style={s.muted}>
              Cerca de {minutes} min, com aquecimento
              {limit && minutes > limit ? ". Passa " + (minutes - limit) + " min do seu tempo" : ""}
            </Text>
            {w.exercises.map(({ sets }, e) => {
              const item = chosen(x, swaps, i, e),
                key = i + "-" + e,
                options = open === key ? optionsFor(x, swaps, i, e) : [];
              return (
                <View key={key} style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingTop: 12 }}>
                  <View style={s.row}>
                    <View style={[s.grow, { flexShrink: 1, gap: 2 }]}>
                      <Text style={s.text}>{item.name}</Text>
                      <Text style={s.muted}>{setText(sets.length, item.set)}</Text>
                    </View>
                    <Btn
                      t={open === key ? "Manter" : "Trocar"}
                      label={(open === key ? "Manter " : "Trocar ") + item.name}
                      go={() => setOpen(open === key ? "" : key)}
                    />
                  </View>
                  <Text style={s.muted}>{item.why.join(" · ")}</Text>
                  {open === key && !options.length && (
                    <Text style={s.muted}>
                      Não há outra opção com seu nível, equipamentos e bloqueios. No editor você pode escolher
                      qualquer exercício do catálogo.
                    </Text>
                  )}
                  {options.map((o) => (
                    <View key={o.exerciseId} style={[s.card, { backgroundColor: c.background }]}>
                      <Text style={s.text}>{o.name}</Text>
                      <Text style={s.muted}>
                        {o.why.slice(1).join(" · ")}
                      </Text>
                      <Btn
                        t="Usar este"
                        label={"Usar " + o.name}
                        on
                        go={() => swap(i, e, o.exerciseId)}
                      />
                    </View>
                  ))}
                </View>
              );
            })}
          </View>
        );
      })}
      <View style={s.card}>
        <Text style={s.tag}>SÉRIES POR SEMANA</Text>
        {x.weekly.map((g) => (
          <Text key={g.group} style={s.text}>
            {g.group} · {g.sets}
            {g.sets < g.lowest ? " (referência: " + g.lowest + " ou mais)" : ""}
          </Text>
        ))}
      </View>
      <View style={s.card}>
        <Text style={s.text}>A ficha é salva inativa. Sua ficha atual não muda até você ativar a nova.</Text>
        <Btn t="Salvar ficha" on go={save} />
        <Btn t="Abrir no editor" go={edit} />
      </View>
    </>
  );
}
