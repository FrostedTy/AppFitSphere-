import React, { useEffect, useState } from "react";
import { BackHandler, Linking, Pressable, ScrollView, Text, View } from "react-native";
import { Btn, s } from "../components/PlanEditor";
import type { Lesson, Source } from "../data/lessons";
import { topics } from "../data/lessons";
import { availableLessons } from "../services/academy";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { byTopic, careText, isReviewed, minutesOf, wasRead, wasUpdated } from "../utils/academy";
import type { Screen } from "../utils/navigation";

const paragraph = { color: c.text, fontSize: 16, lineHeight: 25 };
const draftNote = "Rascunho para avaliação. Nenhum profissional revisou este conteúdo ainda.";

function SourceLine({ source }: { source: Source }) {
  const [failed, fail] = useState(false);
  return (
    <View style={{ gap: 4 }}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={"Abrir a fonte: " + source.name}
        onPress={() => {
          fail(false);
          Linking.openURL(source.url).catch(() => fail(true));
        }}
        style={{ minHeight: 48, justifyContent: "center" }}
      >
        <Text style={[s.text, { textDecorationLine: "underline" }]}>{source.name}</Text>
        <Text style={s.muted}>{source.by}</Text>
      </Pressable>
      <Text style={s.muted}>{source.says}</Text>
      <Text style={[s.muted, { fontSize: 12 }]}>{source.read}</Text>
      {failed && (
        <Text accessibilityRole="alert" style={{ color: c.red, fontSize: 14 }}>
          Não foi possível abrir o navegador.
        </Text>
      )}
    </View>
  );
}

export function Reading({
  lesson: x,
  read,
  mark,
  go,
}: {
  lesson: Lesson;
  read: boolean;
  mark: () => void;
  go: (screen: Screen) => void;
}) {
  return (
    <>
      {!isReviewed(x) && (
        <Text style={{ color: c.orange, fontSize: 14, lineHeight: 20 }}>{draftNote}</Text>
      )}
      <Text style={[paragraph, { fontSize: 18, lineHeight: 27, fontWeight: "600" }]}>{x.idea}</Text>
      <View style={s.card}>
        <Text accessibilityRole="header" style={s.tag}>
          COMO APLICAR
        </Text>
        {x.apply.map((line, i) => (
          <View key={i} style={{ flexDirection: "row", gap: 10 }}>
            <Text style={[paragraph, { color: c.green, fontWeight: "900", minWidth: 16 }]}>{i + 1}</Text>
            <Text style={[paragraph, { flex: 1 }]}>{line}</Text>
          </View>
        ))}
      </View>
      <View style={s.card}>
        <Text accessibilityRole="header" style={s.tag}>
          ERRO COMUM
        </Text>
        <Text style={paragraph}>{x.mistake}</Text>
      </View>
      <View style={s.card}>
        <Text accessibilityRole="header" style={s.tag}>
          QUANDO PROCURAR UM PROFISSIONAL
        </Text>
        <Text style={paragraph}>{x.help}</Text>
      </View>
      <Btn t={read ? "✓ Já li" : "Marcar como lida"} label={read ? "Já li. Desmarcar" : "Marcar como lida"} on={!read} go={mark} />
      {x.open && <Btn t={x.open.label} go={() => go(x.open!.screen)} />}
      <View style={s.card}>
        <Text accessibilityRole="header" style={s.tag}>
          FONTES
        </Text>
        {x.sources.length ? (
          <>
            {x.sources.map((source) => (
              <SourceLine key={source.url} source={source} />
            ))}
            <Text style={s.muted}>
              O texto da aula é do Fit Sphere. As fontes não participaram dele. Os links precisam de internet.
            </Text>
          </>
        ) : (
          <Text style={s.muted}>Esta aula descreve as regras do próprio Fit Sphere.</Text>
        )}
      </View>
      <Text style={s.muted}>{careText}</Text>
      <Text style={[s.muted, { fontSize: 12 }]}>
        Versão {x.version}, de {x.updated}
        {isReviewed(x) ? ". Revisada por profissional em " + x.review!.at : ""}
      </Text>
    </>
  );
}

export function LearnScreen({ db, back, go }: { db: TrainingService; back: () => void; go: (screen: Screen) => void }) {
  const [chosen, choose] = useState<Lesson>(),
    [read, update] = useState(() => db.lessons.read()),
    [error, fail] = useState("");
  const leave = () => {
    fail("");
    if (chosen) choose(undefined);
    else back();
  };
  useEffect(() => {
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      leave();
      return true;
    });
    return () => handler.remove();
  });
  // Runs each time the screen comes back into view: a lesson can also be marked from the questions.
  useEffect(() => update(db.lessons.read()), [db]);
  function mark(x: Lesson) {
    try {
      update(db.lessons.toggle(x));
      fail("");
    } catch {
      fail("Não foi possível guardar neste aparelho. Confira o espaço disponível.");
    }
  }
  const drafts = availableLessons.some((x) => !isReviewed(x));
  const state = (x: Lesson) => (wasRead(read, x) ? " · ✓ Já li" : wasUpdated(read, x) ? " · Atualizada" : "");
  return (
    <View style={s.root}>
      <View style={s.bar}>
        <View style={s.row}>
          <Btn t="‹" label={chosen ? "Voltar às aulas" : "Voltar"} go={leave} />
          <View style={s.grow}>
            <Text style={s.tag}>{chosen ? topics[chosen.topic].toUpperCase() : "FIT SPHERE ACADEMY"}</Text>
            <Text accessibilityRole="header" style={s.h}>
              {chosen?.title ?? "Aprender"}
            </Text>
          </View>
        </View>
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: c.red, fontSize: 15 }}>
            {error}
          </Text>
        )}
      </View>
      {/* Stays mounted, so the list is where it was when the lesson closes. */}
      <ScrollView style={chosen && { display: "none" }} contentContainerStyle={s.body}>
        <Text style={s.muted}>Aulas curtas, com fontes. Funcionam sem internet.</Text>
        {drafts && <Text style={{ color: c.orange, fontSize: 14, lineHeight: 20 }}>{draftNote}</Text>}
        {byTopic(availableLessons).map(({ topic, label, rows }) => (
          <View key={topic} style={s.card}>
            <Text accessibilityRole="header" style={s.tag}>
              {label.toUpperCase()}
            </Text>
            {rows.map((x, i) => (
              <Pressable
                key={x.id}
                accessibilityRole="button"
                onPress={() => choose(x)}
                style={({ pressed }) => ({
                  minHeight: 48,
                  justifyContent: "center",
                  paddingVertical: 8,
                  gap: 2,
                  borderTopWidth: i ? 1 : 0,
                  borderColor: c.border,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Text style={[s.text, { fontSize: 16 }]}>{x.title}</Text>
                <Text style={s.muted}>
                  {minutesOf(x)} min de leitura{state(x)}
                </Text>
              </Pressable>
            ))}
          </View>
        ))}
        <Text style={s.muted}>{careText}</Text>
      </ScrollView>
      {chosen && (
        <ScrollView key={chosen.id} contentContainerStyle={s.body}>
          <Reading lesson={chosen} read={wasRead(read, chosen)} mark={() => mark(chosen)} go={go} />
        </ScrollView>
      )}
    </View>
  );
}
