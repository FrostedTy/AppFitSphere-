import React, { useEffect, useRef, useState } from "react";
import { Modal, ScrollView, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { colors as c } from "../theme";
import type { TrainingService } from "../services/training";
import { days } from "../utils/plans";
import {
  clean,
  durations,
  emptyProfile,
  equipmentNames,
  goals,
  levels,
  merge,
  places,
  same,
  type Profile,
} from "../utils/profile";
import { Btn, s } from "./PlanEditor";

const draftKey = "profile7-draft";
const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((k) => k !== x) : [...list, x]);
export function profileLines(p: Profile) {
  return [
    p.goal && "Objetivo · " + goals[p.goal],
    p.experience && "Experiência · " + p.experience,
    p.days.length && "Dias · " + clean(p).days.map((d) => days[d - 1]).join(", "),
    p.minutes && "Tempo por treino · " + p.minutes + " min",
    p.places.length && "Local · " + p.places.map((k) => places[k]).join(", "),
    p.equipment && "Equipamentos · " + (p.equipment.join(", ") || "Só peso corporal"),
  ].filter((x): x is string => !!x);
}
export function profileState(db: TrainingService) {
  const { conflict, queue } = db.profile.read();
  return conflict
    ? "Há duas versões do perfil. Abra para escolher."
    : queue.length
      ? "Salvo aqui · envio pendente"
      : "";
}

export function TrainingProfile({ db, close }: { db: TrainingService; close: () => void }) {
  const [, refresh] = useState(0),
    [draft, setDraft] = useState(() => db.read<Profile>(draftKey)),
    [recovered] = useState(!!draft),
    [leaving, leave] = useState(false),
    [saved, setSaved] = useState(false),
    [error, fail] = useState("");
  const scroll = useRef<ScrollView>(null);
  const top = () => scroll.current?.scrollTo({ y: 0, animated: false });
  useEffect(() => db.listen(() => refresh((n) => n + 1)), [db]);
  useEffect(() => {
    void db.profile.refresh();
  }, [db]);
  const book = db.profile.read(),
    form = draft ?? book.value,
    dirty = !!draft && !same(draft, book.value);
  function keep(value: Profile | null) {
    setDraft(value);
    fail("");
    try {
      db.write(draftKey, value);
    } catch {
      fail("Alterações sem cópia local. Confira o espaço disponível.");
    }
  }
  // Answers that arrive while editing must not be undone when the draft is saved.
  const seen = useRef(book.value);
  useEffect(() => {
    const before = seen.current;
    if (same(before, book.value)) return;
    seen.current = book.value;
    if (draft) keep(merge(draft, before, book.value).value);
  });
  function set(patch: Partial<Profile>) {
    setSaved(false);
    keep({ ...form, ...patch });
  }
  function save() {
    try {
      db.profile.save(form);
      keep(null);
      setSaved(true);
      top();
    } catch {
      fail("Não foi possível salvar neste aparelho. Confira o espaço disponível.");
    }
  }
  function back() {
    if (leaving) leave(false);
    else if (dirty) leave(true);
    else {
      if (draft) keep(null);
      close();
    }
  }
  return (
    <Modal visible onRequestClose={back} animationType="slide">
      <SafeAreaProvider>
        <SafeAreaView style={s.root}>
          <View style={s.bar}>
            <View style={s.row}>
              <Btn t="‹" label="Voltar" go={back} />
              <View style={s.grow}>
                <Text style={s.tag}>FIT SPHERE / PERFIL</Text>
                <Text accessibilityRole="header" style={s.h}>
                  Perfil de treino
                </Text>
              </View>
            </View>
            <Text accessibilityLiveRegion="polite" style={s.muted}>
              {dirty
                ? recovered && !saved
                  ? "Alterações não salvas recuperadas"
                  : "Alterações não salvas"
                : book.conflict
                  ? "Escolha qual versão manter"
                  : profileState(db) ||
                    (saved ? "Perfil salvo" : "Tudo é opcional e pode mudar quando quiser")}
            </Text>
            {!!error && (
              <Text accessibilityRole="alert" style={{ color: c.red }}>
                {error}
              </Text>
            )}
            {leaving && (
              <View style={s.card}>
                <Text style={s.text}>Descartar as alterações que ainda não foram salvas?</Text>
                <View style={s.row}>
                  <Btn t="Continuar editando" on go={() => leave(false)} />
                  <Btn
                    t="Descartar"
                    danger
                    go={() => {
                      keep(null);
                      close();
                    }}
                  />
                </View>
              </View>
            )}
          </View>
          <ScrollView ref={scroll} contentContainerStyle={s.body} pointerEvents={leaving ? "none" : "auto"}>
            {book.conflict && (
              <View style={s.card}>
                <Text style={s.h}>Qual perfil você quer manter?</Text>
                <Text style={s.muted}>
                  Ele foi alterado em outro lugar enquanto este aparelho tinha mudanças não enviadas.
                </Text>
                <Text style={s.tag}>NESTE APARELHO</Text>
                <Text style={s.text}>{profileLines(book.value).join("\n") || "Nada informado"}</Text>
                <Btn t="Manter o deste aparelho" go={() => db.profile.resolve("device")} />
                <Text style={s.tag}>NA SUA CONTA</Text>
                <Text style={s.text}>{profileLines(book.conflict).join("\n") || "Nada informado"}</Text>
                <Btn
                  t="Usar o da conta"
                  go={() => {
                    keep(null);
                    db.profile.resolve("account");
                  }}
                />
              </View>
            )}
            <View style={s.card}>
              <Text style={s.tag}>OBJETIVO PRINCIPAL</Text>
              <View style={s.row}>
                {(Object.keys(goals) as (keyof typeof goals)[]).map((k) => (
                  <Btn
                    key={k}
                    t={goals[k]}
                    on={form.goal === k}
                    go={() => set({ goal: form.goal === k ? null : k })}
                  />
                ))}
              </View>
            </View>
            <View style={s.card}>
              <Text style={s.tag}>EXPERIÊNCIA COM TREINO</Text>
              <Text style={s.muted}>Também limita a dificuldade das sugestões de troca.</Text>
              <View style={s.row}>
                {levels.map((x) => (
                  <Btn
                    key={x}
                    t={x}
                    on={form.experience === x}
                    go={() => set({ experience: form.experience === x ? null : x })}
                  />
                ))}
              </View>
            </View>
            <View style={s.card}>
              <Text style={s.tag}>DIAS DISPONÍVEIS</Text>
              <View style={s.row}>
                {days.map((x, i) => (
                  <Btn
                    key={x}
                    t={x}
                    on={form.days.includes(i + 1)}
                    go={() => set({ days: toggle(form.days, i + 1) })}
                  />
                ))}
              </View>
              <Text style={s.tag}>TEMPO POR TREINO</Text>
              <View style={s.row}>
                {durations.map((x) => (
                  <Btn
                    key={x}
                    t={x + " min"}
                    on={form.minutes === x}
                    go={() => set({ minutes: form.minutes === x ? null : x })}
                  />
                ))}
              </View>
            </View>
            <View style={s.card}>
              <Text style={s.tag}>ONDE VOCÊ TREINA</Text>
              <View style={s.row}>
                {(Object.keys(places) as (keyof typeof places)[]).map((k) => (
                  <Btn
                    key={k}
                    t={places[k]}
                    on={form.places.includes(k)}
                    go={() => set({ places: toggle(form.places, k) })}
                  />
                ))}
              </View>
            </View>
            <View style={s.card}>
              <Text style={s.tag}>EQUIPAMENTOS DISPONÍVEIS</Text>
              <Text style={s.muted}>
                {form.equipment === null
                  ? "Não informado. As sugestões de troca consideram todos os equipamentos."
                  : "As sugestões de troca usam só o que estiver marcado. Peso corporal está sempre disponível. Marque também bancos e apoios."}
              </Text>
              {form.equipment === null ? (
                <Btn t="Informar equipamentos" go={() => set({ equipment: [] })} />
              ) : (
                <>
                  <View style={s.row}>
                    {equipmentNames
                      .filter((x) => x !== "Peso corporal")
                      .map((x) => (
                        <Btn
                          key={x}
                          t={x}
                          on={form.equipment!.includes(x)}
                          go={() => set({ equipment: toggle(form.equipment!, x) })}
                        />
                      ))}
                  </View>
                  <Btn t="Não informar equipamentos" go={() => set({ equipment: null })} />
                </>
              )}
            </View>
            <Btn t="Salvar perfil" on off={!dirty} go={save} />
            <Btn
              t="Limpar todas as respostas"
              danger
              off={same(form, emptyProfile())}
              go={() => {
                set(emptyProfile());
                top();
              }}
            />
            <Text style={s.muted}>
              Estas respostas ficam na sua conta e não são compartilhadas. O app não pede informações de saúde
              aqui.
            </Text>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
