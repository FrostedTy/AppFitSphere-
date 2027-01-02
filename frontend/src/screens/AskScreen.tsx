import React, { useEffect, useRef, useState } from "react";
import { BackHandler, Keyboard, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Dictate } from "../components/Dictate";
import { Btn, s } from "../components/PlanEditor";
import type { Lesson } from "../data/lessons";
import { topics } from "../data/lessons";
import { availableLessons } from "../services/academy";
import { savedHistory } from "../services/history";
import { todaySources } from "../services/today";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { careText, isReviewed, minutesOf, wasRead } from "../utils/academy";
import { combine } from "../utils/analysis";
import { ask, examples, foodLine, MAX, type Move, type Reply, type Sources, supportText } from "../utils/ask";
import { granted } from "../utils/consents";
import { appended } from "../utils/dictation";
import { credit } from "../utils/foods";
import type { Screen } from "../utils/navigation";
import { Reading } from "./LearnScreen";

/** Only what is already on the device. Opening this screen or asking requests nothing. */
const sourcesOf = (db: TrainingService): Sources => ({
  lessons: availableLessons,
  sessions: () => combine(savedHistory(db)?.items ?? [], db.list()),
  workoutsKnown: () => !!savedHistory(db),
  today: () => todaySources(db, new Date()),
  diary: (day) => ({ meals: db.meals.onDay(day), water: db.meals.waterOn(day), known: db.meals.known(day) }),
  goals: () => db.meals.read(),
  weights() {
    const { consent, rows } = db.body.read(),
      allowed = consent === undefined ? undefined : granted("body", consent);
    // Without the authorization the records do not even reach the answer.
    return { allowed, rows: allowed ? rows : [] };
  },
  sleepAllowed() {
    const { consent } = db.sleep.read();
    return consent === undefined ? undefined : granted("sleep", consent);
  },
});
const FEW = 3,
  MANY = 15;

function MoveLine({ move, blocked }: { move: Move; blocked: boolean }) {
  const [open, show] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => show(!open)}
        style={{ minHeight: 48, justifyContent: "center", gap: 2 }}
      >
        <Text style={[s.text, { fontSize: 16 }]}>
          {move.name} {open ? "▴" : "▾"}
        </Text>
        <Text style={s.muted}>
          {move.group} · {move.equipment}
        </Text>
      </Pressable>
      {blocked && <Text style={{ color: c.orange, fontSize: 14 }}>Você bloqueou este exercício.</Text>}
      {open && (
        <>
          <Text style={[s.text, { fontWeight: "400", lineHeight: 22 }]}>{move.steps}</Text>
          <Text style={s.muted}>Dica: {move.cue}</Text>
        </>
      )}
    </View>
  );
}
function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.card}>
      <Text accessibilityRole="header" style={s.tag}>
        {title}
      </Text>
      {children}
    </View>
  );
}
function Answer({
  reply,
  blocked,
  read,
  go,
}: {
  reply: Reply;
  blocked: string[];
  read: (x: Lesson) => void;
  go: (screen: Screen) => void;
}) {
  const [all, showAll] = useState(false);
  if (reply.kind === "none")
    return (
      <Card title="NÃO ENCONTREI">
        <Text style={s.text}>Não encontrei isso no Fit Sphere.</Text>
        <Text style={s.muted}>
          Tente com poucas palavras. Eu busco em: {Object.values(topics).join(", ").toLowerCase()}, exercícios, valores de
          alimentos e seus registros de hoje.
        </Text>
      </Card>
    );
  if (reply.kind === "health" || reply.kind === "eating" || reply.kind === "crisis")
    return (
      <Card title={reply.kind === "health" ? "ISSO EU NÃO RESPONDO" : "CUIDE DE VOCÊ"}>
        {reply.lines.map((x) => (
          <Text key={x} style={[s.text, { fontSize: 16, lineHeight: 24, fontWeight: "400" }]}>
            {x}
          </Text>
        ))}
      </Card>
    );
  if (reply.kind === "found")
    return (
      <>
        {!!reply.lessons.length && (
          <Card title="AULAS">
            {reply.lessons.map((x) => (
              <Pressable key={x.id} accessibilityRole="button" onPress={() => read(x)} style={{ minHeight: 48, justifyContent: "center", gap: 4 }}>
                <Text style={[s.text, { fontSize: 16 }]}>{x.title}</Text>
                <Text style={s.muted}>{x.idea}</Text>
                <Text style={[s.muted, { color: c.green }]}>
                  Ler a aula, {minutesOf(x)} min, com fontes{isReviewed(x) ? "" : " · Rascunho"}
                </Text>
              </Pressable>
            ))}
          </Card>
        )}
        {!!reply.moves.length && (
          <Card title="EXERCÍCIOS">
            {reply.moves.slice(0, all ? MANY : FEW).map((x) => (
              <MoveLine key={x.id} move={x} blocked={blocked.includes(x.id)} />
            ))}
            {reply.moves.length > FEW && !all && (
              <Btn t={"Mostrar mais " + (Math.min(reply.moves.length, MANY) - FEW)} go={() => showAll(true)} />
            )}
            {reply.moves.length > MANY && all && (
              <Text style={s.muted}>
                Há mais {reply.moves.length - MANY}. Escreva também o equipamento, como barra ou elástico, para reduzir a lista.
              </Text>
            )}
          </Card>
        )}
        {!!reply.foods.length && (
          <Card title="ALIMENTOS · POR 100 G">
            {reply.foods.map((x) => (
              <View key={x.id} style={{ gap: 4 }}>
                <Text style={[s.text, { fontSize: 16 }]}>{x.name}</Text>
                <Text style={s.muted}>{foodLine(x)}</Text>
              </View>
            ))}
            <Text style={[s.muted, { fontSize: 12 }]}>{credit}</Text>
          </Card>
        )}
      </>
    );
  return (
    <Card title={reply.kind === "path" ? "ONDE FICA" : "NOS SEUS REGISTROS"}>
      <Text style={s.muted}>{reply.title}</Text>
      {reply.kind === "value" && <Text style={s.h}>{reply.value}</Text>}
      {reply.lines.map((x, i) => (
        <Text key={i} style={reply.kind === "path" ? s.text : s.muted}>
          {x}
        </Text>
      ))}
      {reply.open && <Btn t={reply.open.label} go={() => go(reply.open!.screen)} />}
    </Card>
  );
}

export function AskScreen({ db, back, go }: { db: TrainingService; back: () => void; go: (screen: Screen) => void }) {
  const [text, type] = useState(""),
    [listening, listen] = useState(false),
    // The number gives each answer its own state, even when the question repeats.
    [answer, show] = useState<{ n: number; question: string; reply: Reply }>(),
    [lesson, choose] = useState<Lesson>(),
    [read, update] = useState(() => db.lessons.read()),
    [error, fail] = useState("");
  const scroll = useRef<ScrollView>(null);
  const leave = () => {
    fail("");
    if (lesson) return choose(undefined);
    // Nothing of the question stays behind.
    type("");
    show(undefined);
    back();
  };
  useEffect(() => {
    const handler = BackHandler.addEventListener("hardwareBackPress", () => {
      leave();
      return true;
    });
    return () => handler.remove();
  });
  // Runs each time the screen comes back into view: the records may have changed on the one it opened.
  useEffect(() => {
    update(db.lessons.read());
    show((old) => {
      try {
        return old && { ...old, reply: ask(old.question, sourcesOf(db)) };
      } catch {
        return undefined;
      }
    });
  }, [db]);
  function submit(question: string) {
    if (!question.trim()) return;
    Keyboard.dismiss();
    fail("");
    type(question);
    try {
      const reply = ask(question, sourcesOf(db));
      show((old) => ({ n: (old?.n ?? 0) + 1, question: question.trim(), reply }));
      scroll.current?.scrollTo({ y: 0, animated: false });
    } catch {
      fail("Não foi possível ler os dados deste aparelho. Tente de novo.");
    }
  }
  function open(x: Lesson) {
    update(db.lessons.read());
    choose(x);
  }
  return (
    <View style={s.root}>
      <View style={s.bar}>
        <View style={s.row}>
          <Btn t="‹" label={lesson ? "Voltar à pergunta" : "Voltar"} go={leave} />
          <View style={s.grow}>
            <Text style={s.tag}>{lesson ? topics[lesson.topic].toUpperCase() : "BUSCA SEM IA, NESTE APARELHO"}</Text>
            <Text accessibilityRole="header" style={s.h}>
              {lesson?.title ?? "Pergunte ao Fit Sphere"}
            </Text>
          </View>
        </View>
        {!!error && (
          <Text accessibilityRole="alert" style={{ color: c.red, fontSize: 15 }}>
            {error}
          </Text>
        )}
      </View>
      {/* Stays mounted, so the answer is still there when the lesson closes. */}
      <ScrollView ref={scroll} style={lesson && { display: "none" }} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <Text style={s.muted}>{careText}</Text>
        <TextInput
          accessibilityLabel="Sua pergunta"
          placeholder="Por exemplo: como faço agachamento?"
          placeholderTextColor={c.muted}
          value={text}
          maxLength={MAX}
          onChangeText={type}
          returnKeyType="search"
          onSubmitEditing={() => !listening && submit(text)}
          style={s.input}
        />
        <Btn t="Perguntar" on off={!text.trim() || listening} go={() => submit(text)} />
        <Dictate label="Ditar a pergunta" live={listen} add={(x) => type((old) => appended(answer?.question === old.trim() ? "" : old, x, MAX))} />
        {answer && (
          <View accessibilityLiveRegion="polite" style={{ gap: 14 }}>
            <Text style={s.muted}>Você perguntou: {answer.question}</Text>
            <Answer key={answer.n} reply={answer.reply} blocked={db.blocks.read()} read={open} go={go} />
          </View>
        )}
        <Card title={answer ? "OUTRAS PERGUNTAS" : "VOCÊ PODE PERGUNTAR"}>
          {examples.map((x) => (
            <Btn key={x} t={x} go={() => submit(x)} />
          ))}
        </Card>
        <Text style={s.text}>{supportText}</Text>
        <Text style={s.muted}>
          Eu procuro palavras, não converso. A pergunta não sai deste aparelho e não fica guardada. As respostas só informam:
          nada muda nas suas fichas, metas ou registros.
        </Text>
      </ScrollView>
      {lesson && (
        <ScrollView key={lesson.id} contentContainerStyle={s.body}>
          <Reading
            lesson={lesson}
            read={wasRead(read, lesson)}
            mark={() => {
              try {
                update(db.lessons.toggle(lesson));
                fail("");
              } catch {
                fail("Não foi possível guardar neste aparelho. Confira o espaço disponível.");
              }
            }}
            go={go}
          />
        </ScrollView>
      )}
    </View>
  );
}
