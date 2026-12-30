import { countLabel, orderedBlocks } from "../utils/launch";
import NetInfo from "@react-native-community/netinfo";
import {SafeAreaProvider,SafeAreaView} from "react-native-safe-area-context";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { randomUUID } from "expo-crypto";
import { apiRequest } from "../services/api";
import { loadDetail, loadFilters } from "../services/catalog";
import type { Workout } from "../types/workouts";
import { ExerciseCatalog } from "./ExerciseCatalog";
import { colors as c } from "../theme";
import { suggestions } from "../utils/profile";
import {
  blank,
  days,
  dayChange,
  move,
  newItem,
  summary,
  fields,
  kinds,
  metrics,
  numbers,
  payload,
  retryKeys,
  timeNote,
  type Plan,
  type Block,
  type Target,
  type Item,
  type Option,
  type Pref,
  type Entry,
} from "../utils/plans";
const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.background },
  body: { padding: 16, gap: 14, paddingBottom: 48 },
  row: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  bar: { padding: 14, borderColor: c.border, borderBottomWidth: 1, gap: 8 },
  card: {
    backgroundColor: c.surface,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: c.border,
    gap: 12,
  },
  button: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 13,
    paddingVertical: 10,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 13,
    backgroundColor: c.raised,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: c.text,
    fontSize: 16,
    borderWidth: 1,
    borderRadius: 12,
    borderColor: c.border,
    backgroundColor: c.background,
  },
  title: { color: c.text, fontWeight: "900", fontSize: 25 },
  h: { color: c.text, fontSize: 18, fontWeight: "800" },
  tag: { color: c.green, fontSize: 12, fontWeight: "900", letterSpacing: 1.3 },
  muted: { color: c.muted, fontSize: 14, lineHeight: 20 },
  text: { color: c.text, fontSize: 15, fontWeight: "600" },
  grow: { flexGrow: 1, flexBasis: 120, gap: 6 },
});
function Btn({
  t,
  go,
  on = false,
  off = false,
  danger = false,
  label,
}: {
  t: string;
  go: () => void;
  on?: boolean;
  off?: boolean;
  danger?: boolean;
  label?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? t}
      accessibilityState={{ disabled: off, selected: on }}
      disabled={off}
      onPress={go}
      style={({ pressed }) => [
        s.button,
        on && { backgroundColor: c.green, borderColor: c.green },
        { opacity: off ? 0.44 : pressed ? 0.72 : 1 },
      ]}
    >
      <Text style={[s.text, { color: on ? c.background : danger ? c.red : c.text, textAlign: "center" }]}>
        {t}
      </Text>
    </Pressable>
  );
}
function Field({
  label,
  value,
  change,
  max = 2000,
  num = false,
}: {
  label: string;
  value?: string | null;
  change: (x: string) => void;
  max?: number;
  num?: boolean;
}) {
  return (
    <View style={num ? s.grow : { gap: 6 }}>
      <Text style={s.muted}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={String(value ?? "")}
        style={s.input}
        keyboardType={num ? "decimal-pad" : "default"}
        maxLength={max}
        onChangeText={change}
        multiline={!num && max > 120}
      />
    </View>
  );
}
const splits = ["Full Body", "AB", "ABC", "ABCD", "ABCDE", "ABCDEF", "Upper Lower", "Push Pull Legs"];
const reasons = {
  variation: "Prefiro outra variação",
  dislike: "Não gosto",
  missing: "Equipamento indisponível",
  busy: "Equipamento ocupado",
  discomfort: "Desconforto",
  other: "Outro",
};
const preference = { reject: "Rejeitar", avoid: "Evitar", restrict: "Bloquear" };
const actions = {
  activate: "Ativar",
  deactivate: "Desativar",
  archive: "Arquivar",
  restore: "Reativar",
  delete: "Excluir definitivamente",
  duplicate: "Duplicar",
};
const tiers = {
  similar: "Padrão semelhante",
  focus: "Foco comum • movimento diferente",
  limited: "Compatibilidade limitada",
};
const toggle = (list: string[], x: string) => (list.includes(x) ? list.filter((k) => k !== x) : [...list, x]);
const replace = <T,>(rows: T[], i: number, v: T) => rows.map((r, j) => (j === i ? v : r));
const omit = <T,>(rows: T[], i: number) => rows.filter((_, j) => j !== i);
type Screen = "library" | "editor" | "week" | "block" | "sets" | "swap" | "summary" | "prefs";
const titles = {
  library: "Minhas fichas",
  editor: "Editar ficha",
  week: "Semana",
  block: "Treino",
  sets: "Séries",
  swap: "Substituir",
  summary: "Resumo",
  prefs: "Preferências",
};
function readPlan(plan: Plan): Plan {
  return {
    ...plan,
    workouts: plan.workouts.map((w) => ({
      ...w,
      exercises: w.exercises.map((i) => ({ ...i, sets: i.sets.map((t) => ({ ...t })) })),
    })),
  };
}
const root = "/api/v1/plans";
export function PlanEditor({
  training, preferencesFirst=false,
  token,
  close,
  start,
}: {
  preferencesFirst?:boolean;
  training: import("../services/training").TrainingService;
  token: string;
  close: () => void;
  start: (p: Plan, w: Block) => void;
}) {
  const [screen, setScreen] = useState<Screen>("library"),
    [list, setList] = useState<Plan[]>(() => training.read<Plan[]>("plan-library") ?? []),
    [loaded, setLoaded] = useState(false),
    [plan, setPlan] = useState(blank);
  const [workoutIndex, setWorkoutIndex] = useState(0),
    [exerciseIndex, setExerciseIndex] = useState(0),
    [seriesIndex, setSeriesIndex] = useState(0);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [dirty, setDirty] = useState(false),
    [notice, setNotice] = useState("");
  const [confirm, setConfirmation] = useState<{ text: string; yes: () => void }>();
  const [picker, setPicker] = useState<"add" | "prefs" | "manual">();
  const [pref, setPreferences] = useState<Pref>({
      version: 0,
      entries: [],
      equipment: null,
      experience: null,
    }),
    [opts, setOptions] = useState<Record<string, string[]>>({});
  const [reason, setReason] = useState<keyof typeof reasons>("variation"),
    [blocked, setBlocked] = useState<string[]>([]),
    [choices, setChoices] = useState<Option[]>();
  const [day, setDay] = useState(1),
    [more, setMore] = useState(false),
    [archived, setArchived] = useState(false);
  const [draft, setDraft] = useState(() => training.read<Plan>("plan-draft"));
  const [advanced, setAdvanced] = useState(false);
  const [, refreshProfile] = useState(0);
  const profile = training.profile.read().value;
  useEffect(() => {
    if (preferencesFirst) return;
    const show = () => refreshProfile((n) => n + 1);
    void Promise.resolve(training.profile.refresh()).then(show);
    void training.blocks.refresh().then(show, () => {});
  }, [training, preferencesFirst]);
  function clearDraft() {
    training.write("plan-draft", null);
    setDraft(null);
  }
  useEffect(() => {
    if (!dirty || screen === "prefs" || screen === "library") return;
    try {
      training.write("plan-draft", plan);
    } catch {
      setError("Falha ao gravar o rascunho neste dispositivo.");
    }
  }, [dirty, plan, screen, training]);
  const guard = useRef(false),
    scroll = useRef<ScrollView>(null);
  const send = useMemo(() => retryKeys(randomUUID), [token]);
  const w = plan.workouts[workoutIndex],
    i = w?.exercises[exerciseIndex],
    t = i?.sets[seriesIndex];
  const stats = useMemo(() => summary(plan), [plan]);
  function go(to: Screen) {
    setError("");
    setNotice("");
    setScreen(to);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  function ask(text: string, yes: () => void) {
    setConfirmation({ text, yes });
  }
  function change(patch: Partial<Plan>) {
    setPlan({ ...plan, ...patch });
    setDirty(true);
    setError("");
    setNotice("");
  }
  function block(patch: Partial<Block>) {
    change({ workouts: replace(plan.workouts, workoutIndex, { ...w, ...patch }) });
  }
  function item(patch: Partial<Item>) {
    block({ exercises: replace(w.exercises, exerciseIndex, { ...i, ...patch }) });
  }
  function target(patch: Partial<Target>) {
    item({ sets: replace(i.sets, seriesIndex, { ...t, ...patch }) });
  }
  function update(patch: Partial<Pref>) {
    setPreferences({ ...pref, ...patch });
    setDirty(true);
  }
  async function task(fn: () => Promise<void>) {
    if (guard.current) return;
    guard.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      guard.current = false;
      setBusy(false);
    }
  }
  const get = <T,>(path: string) => apiRequest<T>(root + path, { token });
  const write = <T,>(path: string, body: unknown, method: "PUT" | "POST" = "POST") =>
    send(method + path, body, (idempotencyKey) =>
      apiRequest<T>(root + path, { token, method, body, idempotencyKey }),
    );
  async function openPreferences() {
    // Both screens share equipment and experience. Send pending profile answers before reading.
    await training.profile.refresh();
    const [a, b] = await Promise.all([get<Pref>("/preferences"), loadFilters(token)]);
    setPreferences(a);
    setOptions(b);
    go("prefs");
  }
  async function refresh(offset = 0) {
    const rows = await get<Plan[]>("?limit=50&offset=" + offset);
    const next = offset ? [...list, ...rows] : rows;
    training.write("plan-library", next);
    setLoaded(true);
    setList(next);
    setMore(rows.length === 50);
  }
  useEffect(() => {
    void task(async()=>{
      if(preferencesFirst){
        await openPreferences();
      }else await refresh();
    });
  }, []);
  useEffect(() => {
    if (screen !== "library" || preferencesFirst) return;
    let disconnected = false;
    return NetInfo.addEventListener(state => {
      if (state.isConnected === false) disconnected = true;
      if (state.isConnected && disconnected) {
        disconnected = false;
        void task(() => refresh());
      }
    });
  }, [training, screen, preferencesFirst]);
  useEffect(() => {
    if (!dirty || Platform.OS !== "web") return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function back() {
    if (busy) return;
    if (confirm) {
      setConfirmation(undefined);
      return;
    }
    if (screen === "library") {
      close();
      return;
    }
    if (screen === "editor" || screen === "prefs") {
      const discard = () => {
        if (screen === "editor") clearDraft();
        setDirty(false);
        go("library");
        void task(() => refresh());
      };
      if (dirty) ask("Descartar as alterações que ainda não foram salvas?", discard);
      else discard();
      return;
    }
    go(screen === "swap" ? "sets" : screen === "sets" ? "block" : "editor");
  }
  function open(value: Plan) {
    setPlan(readPlan(value));
    setDirty(false);
    go("editor");
  }
  function save() {
    void task(async () => {
      if (screen === "prefs") {
        const updated = await write<Pref>(
          "/preferences/save",
          { ...pref, entries: pref.entries.map(({ name, ...x }) => x) },
          "PUT",
        );
        setPreferences({ ...pref, version: updated.version });
        training.blocks.keep(pref.entries);
        setDirty(false);
        setNotice("Preferências salvas.");
        return;
      }
      const saved = await write<Plan>(plan.id ? "/" + plan.id : "", payload(plan), plan.id ? "PUT" : "POST");
      if (saved.active) training.planChanged(saved);
      clearDraft();
      open(saved);
      setNotice("Ficha salva. Escolha um treino para iniciar.");
    });
  }
  function state(row: Plan, a: keyof typeof actions) {
    const run = () =>
      void task(async () => {
        const path = "/" + row.id;
        if (a === "duplicate") {
          open(await write<Plan>(path + "/duplicate", { version: row.version }));
          setNotice("Cópia independente criada.");
          return;
        }
        await write(path + "/state", { version: row.version, action: a });
        if (a === "activate" || row.active) training.planChanged(null);
        await refresh();
        setNotice("Lista atualizada.");
      });
    if (["delete", "archive", "activate"].includes(a))
      ask(
        actions[a] +
          " “" +
          row.name +
          "”? " +
          (a === "activate"
            ? "A ficha ativa anterior será desativada."
            : a === "archive"
              ? "As sessões serão preservadas."
              : "Só é possível excluir fichas sem sessões. Esta ação é permanente."),
        run,
      );
    else run();
  }
  function swap(x: Item) {
    if (x.exercise.id === i.exercise.id) {
      setError("Escolha outro exercício.");
      return;
    }
    ask(
      "Trocar por " +
        x.exercise.name +
        "? As séries e observações deste exercício serão removidas. Revise as novas metas antes de salvar." +
        (w.exercises.some((v) => v.exercise.id === x.exercise.id)
          ? " Este exercício já está no treino."
          : ""),
      () => {
        item(x);
        setSeriesIndex(0);
        go("sets");
        setNotice("Defina as séries do novo exercício. Nenhuma carga foi transferida.");
      },
    );
  }
  const select = async (rows: Item[]) => {
    const mode = picker;
    if (mode === "add" && w.exercises.length + rows.length > 100)
      throw Error("Use até 100 exercícios por treino.");
    if (mode === "manual" && rows.length !== 1) throw Error("Selecione apenas uma alternativa.");
    setPicker(undefined);
    if (mode === "manual") {
      swap(rows[0]);
      return;
    }
    if (mode === "prefs") {
      const entries = [...pref.entries];
      for (const { exercise: x } of rows)
        if (!entries.some((a) => a.exerciseId === x.id))
          entries.push({ exerciseId: x.id, name: x.name, kind: "avoid" });
      update({ entries });
      return;
    }
    const add = () => block({ exercises: [...w.exercises, ...rows] });
    if (rows.some((x) => w.exercises.some((v) => v.exercise.id === x.exercise.id)))
      ask("Há exercício repetido. Incluir a seleção mesmo assim?", add);
    else add();
  };
  function addBlock() {
    const j = plan.workouts.length;
    const label =
      plan.split === "Upper Lower"
        ? ["Upper", "Lower"][j]
        : plan.split === "Push Pull Legs"
          ? ["Push", "Pull", "Legs"][j]
          : plan.split === "Full Body" && !j
            ? "Full Body"
            : undefined;
    change({
      workouts: [
        ...plan.workouts,
        { name: label ?? "Treino " + String.fromCharCode(65 + j), weekdays: [], notes: "", exercises: [] },
      ],
    });
    setWorkoutIndex(j);
    go("block");
  }
  function nextSet(copy = false) {
    const sets = [
      ...i.sets,
      copy
        ? { ...t }
        : {
            kind: "work" as const,
            bodyweight: !!i.exercise.tracking?.match(/Peso corporal|Assistência|adicional/),
          },
    ];
    item({ sets });
    setSeriesIndex(sets.length - 1);
  }
  function checkSet() {
    try {
      numbers(t, i.exercise.tracking);
      return "";
    } catch (e) {
      return (e as Error).message;
    }
  }
  const bans = training.blocks.read();
  const lib = screen === "library",
    editable = ["editor", "block", "week", "sets", "prefs"].includes(screen);
  const assigned = plan.workouts.findIndex((x) => x.weekdays.includes(day));
  const view = list.filter((x) => !!x.archivedAt === archived);
  const offered = suggestions(plan, profile),
    unused = offered.filter((x) => x.state === "free"),
    dayNames = (list: number[]) => list.map((d) => days[d - 1]).join(", "),
    free = plan.available.filter((d) => !plan.workouts.some((x) => x.weekdays.includes(d)));
  return (
    <Modal visible onRequestClose={back} animationType="slide">
      <SafeAreaProvider><SafeAreaView style={s.root}>
        <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={s.bar}>
            <View style={s.row}>
              <Btn t="‹" label="Voltar" go={back} />
              <View style={s.grow}>
                <Text style={s.tag}>FIT SPHERE / {dirty ? "RASCUNHO" : "PLANEJAMENTO"}</Text>
                <Text accessibilityRole="header" style={s.title}>
                  {titles[screen]}
                </Text>
              </View>
              {editable && <Btn t="Salvar" on off={!dirty || busy || !!confirm} go={save} />}
            </View>
            {busy && <ActivityIndicator color={c.green} />}
            {!!error && (
              <Text accessibilityRole="alert" style={{ color: c.red }}>
                {error}
              </Text>
            )}
            {!!notice && (
              <Text accessibilityLiveRegion="polite" style={{ color: c.green }}>
                {notice}
              </Text>
            )}
            {confirm && (
              <View style={s.card}>
                <Text style={s.text}>{confirm.text}</Text>
                <View style={s.row}>
                  <Btn t="Cancelar" go={() => setConfirmation(undefined)} />
                  <Btn
                    on
                    t="Confirmar"
                    go={() => {
                      setConfirmation(undefined);
                      confirm.yes();
                    }}
                  />
                </View>
              </View>
            )}
          </View>
          <ScrollView
            ref={scroll}
            pointerEvents={busy || confirm ? "none" : "auto"}
            contentContainerStyle={s.body}
            keyboardShouldPersistTaps="handled"
          >
            {lib && draft && (
              <View style={s.card}>
                <Text style={s.h}>Rascunho local · {draft.name || "Sem nome"}</Text>
                <Text style={s.muted}>Alterações ainda não enviadas.</Text>
                <Btn
                  t="Recuperar"
                  on
                  go={() =>
                    ask("Retomar o rascunho local?", () => {
                      open(draft);
                      setDirty(true);
                    })
                  }
                />
                <Btn
                  t="Descartar rascunho"
                  danger
                  go={() => ask("Excluir somente o rascunho deste aparelho?", clearDraft)}
                />
              </View>
            )}
            {lib && list.length > 0 && (busy || error) ? <Text style={s.muted}>Exibindo a última lista salva nesta conta.</Text> : null}
            {lib && !draft && (
              <>
                <View style={s.row}>
                  <Btn on t="＋ Nova ficha" go={() => open(blank())} />
                  <Btn
                    t="Preferências"
                    go={() =>
                      void task(async () => {
                        await openPreferences();
                      })
                    }
                  />
                </View>
                <View style={s.row}>
                  <Btn t="Fichas" on={!archived} go={() => setArchived(false)} />
                  <Btn t="Arquivadas" on={archived} go={() => setArchived(true)} />
                </View>
                {loaded && !error && !busy && !view.length && (
                  <View style={s.card}>
                    <Text style={s.h}>{archived ? "Sem fichas arquivadas" : "Organize sua semana"}</Text>
                    <Text style={s.muted}>
                      {archived
                        ? "Fichas arquivadas podem ser reativadas."
                        : "Crie uma ficha vazia ou monte uma rotina com vários treinos."}
                    </Text>
                  </View>
                )}
                {view.map((row) => (
                  <View key={row.id} style={s.card}>
                    <Text style={s.tag}>
                      {row.active ? "● ATIVA" : row.archivedAt ? "ARQUIVADA" : row.split || "PERSONALIZADA"}
                    </Text>
                    <Text style={s.h}>{row.name}</Text>
                    <Text style={s.muted}>
                      {countLabel(row.workouts.length,"treino")} · {countLabel(new Set(row.workouts.flatMap(v=>v.weekdays)).size,"dia")}
                      por semana
                    </Text>
                    {row.workouts.map((b) => (
                      <Text key={b.id} style={s.text}>
                        {b.name} · {b.weekdays.map((d) => days[d - 1]).join("  ") || "Sem agenda"}
                      </Text>
                    ))}
                    <View style={s.row}>
                      {!archived && (
                        <Btn
                          t="Abrir"
                          on
                          go={() => void task(async () => open(await get<Plan>("/" + row.id)))}
                        />
                      )}
                      {(
                        (archived
                          ? ["restore", "delete"]
                          : [
                              row.active ? "deactivate" : "activate",
                              "duplicate",
                              "archive",
                            ]) as (keyof typeof actions)[]
                      ).map((a) => (
                        <Btn key={a} t={actions[a]} danger={a === "delete"} go={() => state(row, a)} />
                      ))}
                    </View>
                  </View>
                ))}
                {more && <Btn t="Carregar mais" go={() => void task(() => refresh(list.length))} />}
                <Btn t="Atualizar lista" go={() => void task(() => refresh())} />
              </>
            )}
            {screen === "editor" && (
              <>
                {!!offered.length && (
                  <View style={s.card}>
                    <Text style={s.tag}>SUGESTÃO DO SEU PERFIL</Text>
                    {offered.map((x) => (
                      <View key={x.name} style={s.row}>
                        <Text style={[s.text, s.grow]}>
                          {x.name} · {x.text}
                        </Text>
                        <Btn
                          t={x.state === "used" ? "Na ficha" : x.state === "filled" ? "Já preenchido" : "Usar"}
                          label={
                            x.state === "used"
                              ? x.name + " do perfil na ficha"
                              : x.state === "filled"
                                ? x.name + " já preenchido"
                                : "Usar " + x.name.toLowerCase() + " do perfil"
                          }
                          off={x.state !== "free"}
                          go={() => change(x.patch)}
                        />
                      </View>
                    ))}
                    <Text style={s.muted}>
                      Os dias entram como livres e o local vai para a descrição. Você pode mudar tudo depois.
                    </Text>
                    {offered.length > 1 && (
                      <Btn
                        t="Usar tudo"
                        off={!unused.length}
                        go={() => change(Object.assign({}, ...unused.map((x) => x.patch)))}
                      />
                    )}
                  </View>
                )}
                <View style={s.card}>
                  <Field
                    label="Nome da ficha"
                    max={120}
                    value={plan.name}
                    change={(name) => change({ name })}
                  />
                  <View style={s.row}>
                    <Btn t={"Semana · " + countLabel(stats.days,"dia")} go={() => go("week")} />
                    <Btn t="Resumo" go={() => go("summary")} />
                  </View>
                  <Text style={s.tag}>TREINOS / {plan.workouts.length}</Text>
                  {!plan.workouts.length && (
                    <Text style={s.muted}>Salve agora ou adicione seu primeiro treino.</Text>
                  )}
                  {plan.workouts.map((v, j) => (
                    <View key={v.id ?? j} style={{ gap: 8 }}>
                      <Text style={s.h}>{v.name}</Text>
                      <Text style={s.muted}>
                        {v.exercises.length} {v.exercises.length === 1 ? "exercício" : "exercícios"} ·{" "}
                        {v.weekdays.slice().sort((a,b)=>a-b).map((d) => days[d - 1]).join(", ") || "Sem agenda"}
                      </Text>
                      <View style={s.row}>
                        <Btn
                          t="Editar treino"
                          go={() => {
                            setWorkoutIndex(j);
                            go("block");
                          }}
                        />
                        <Btn
                          t="Iniciar"
                          off={dirty || !v.id || !v.exercises.length}
                          go={() =>
                            ask(
                              "Iniciar sessão independente de " + v.name + "?",
                              () => void task(async () => start(plan, v)),
                            )
                          }
                        />
                        <Btn
                          t="↑"
                          label="Antecipar treino"
                          off={!j}
                          go={() => change({ workouts: move(plan.workouts, j, -1) })}
                        />
                        <Btn
                          t="↓"
                          label="Adiar treino"
                          off={j === plan.workouts.length - 1}
                          go={() => change({ workouts: move(plan.workouts, j, 1) })}
                        />
                      </View>
                    </View>
                  ))}
                  <Btn t="＋ Treino" on off={plan.workouts.length >= 14} go={addBlock} />
                </View>
                <View style={s.card}>
                  <Text style={s.tag}>ORGANIZAÇÃO OPCIONAL</Text>
                  <Field
                    label="Divisão personalizada"
                    max={60}
                    value={plan.split}
                    change={(split) => change({ split })}
                  />
                  <View style={s.row}>
                    {splits.map((x) => (
                      <Btn
                        t={x}
                        key={x}
                        on={plan.split === x}
                        go={() => change({ split: plan.split === x ? "" : x })}
                      />
                    ))}
                  </View>
                  <Text style={s.muted}>
                    A divisão sugere nomes para os próximos treinos. Você define as séries.
                  </Text>
                  <Field label="Objetivo" value={plan.goal} change={(goal) => change({ goal })} />
                  <Field
                    label="Descrição"
                    value={plan.description}
                    change={(description) => change({ description })}
                  />
                  <Field label="Observações" value={plan.notes} change={(notes) => change({ notes })} />
                </View>
              </>
            )}
            {screen === "week" && (
              <>
                <Text style={s.muted}>
                  Escolha o dia e depois o treino. Repetir um treino reutiliza a mesma prescrição.
                </Text>
                <View style={s.card}>
                  {days.map((name, j) => (
                    <Btn
                      key={name}
                      t={
                        name +
                        "   ·   " +
                        (plan.workouts.find((x) => x.weekdays.includes(j + 1))?.name ??
                          (plan.available.includes(j + 1) ? "Livre" : "Descanso"))
                      }
                      on={day === j + 1}
                      go={() => setDay(j + 1)}
                    />
                  ))}
                </View>
                <Text style={s.tag}>{days[day - 1].toUpperCase()} / PROGRAMAÇÃO</Text>
                <View style={s.row}>
                  <Btn
                    t="Descanso"
                    on={!plan.available.includes(day)}
                    go={() => change(dayChange(plan, day, -2))}
                  />
                  <Btn
                    t="Disponível"
                    on={plan.available.includes(day) && assigned < 0}
                    go={() => change(dayChange(plan, day, -1))}
                  />
                  {plan.workouts.map((v, j) => (
                    <Btn key={j} t={v.name} on={assigned === j} go={() => change(dayChange(plan, day, j))} />
                  ))}
                </View>
                {!plan.workouts.length && <Btn t="Criar treino" go={addBlock} />}
                <Btn t="Voltar à ficha" go={back} />
              </>
            )}
            {screen === "block" && w && (
              <>
                <View style={s.card}>
                  <Field label="Nome do treino" max={120} value={w.name} change={(name) => block({ name })} />
                  <View style={s.row}>
                    {days.map((d, j) => {
                      const other = plan.workouts.findIndex((v) => v.weekdays.includes(j + 1));
                      const assign = () =>
                        change(dayChange(plan, j + 1, other === workoutIndex ? -1 : workoutIndex));
                      return (
                        <Btn
                          t={d}
                          key={d}
                          on={other === workoutIndex}
                          go={() =>
                            other >= 0 && other !== workoutIndex
                              ? ask(
                                  "Mover " + d + " de " + plan.workouts[other].name + " para este treino?",
                                  assign,
                                )
                              : assign()
                          }
                        />
                      );
                    })}
                  </View>
                  {!!free.length && (
                    <Text style={s.muted}>Dias livres na ficha · {dayNames(free)}</Text>
                  )}
                  {!!profile.minutes && <Text style={s.muted}>{timeNote(w, profile.minutes)}</Text>}
                  <Field label="Observações do treino" value={w.notes} change={(notes) => block({ notes })} />
                </View>
                <Btn t="＋ Adicionar exercícios" on go={() => setPicker("add")} />
                {w.exercises.map((v, j) => (
                  <View key={j} style={s.card}>
                    <Text style={s.tag}>
                      {String(j + 1).padStart(2, "0")} /{" "}
                      {v.exercise.archivedAt ? "ARQUIVADO" : v.exercise.muscleGroup || "PERSONALIZADO"}
                      {bans.includes(v.exercise.id) && <Text style={{ color: c.red }}> / BLOQUEADO</Text>}
                    </Text>
                    <Text style={s.h}>{v.exercise.name}</Text>
                    <Text style={s.muted}>
                      {v.sets.length} {v.sets.length === 1 ? "série" : "séries"} ·{" "}
                      {v.exercise.equipment.join(" + ")}
                    </Text>
                    <View style={s.row}>
                      <Btn
                        t="Editar séries"
                        go={() => {
                          setExerciseIndex(j);
                          setSeriesIndex(0);
                          go("sets");
                        }}
                      />
                      <Btn
                        t="Substituir"
                        go={() => {
                          setExerciseIndex(j);
                          setSeriesIndex(0);
                          setBlocked([]);
                          setChoices(undefined);
                          setReason("variation");
                          go("swap");
                        }}
                      />
                      <Btn
                        t="↑"
                        label={"Subir " + v.exercise.name}
                        off={!j}
                        go={() => block({ exercises: move(w.exercises, j, -1) })}
                      />
                      <Btn
                        t="↓"
                        label={"Descer " + v.exercise.name}
                        off={j === w.exercises.length - 1}
                        go={() => block({ exercises: move(w.exercises, j, 1) })}
                      />
                      {!v.exercise.archivedAt && (
                        <Btn
                          t={bans.includes(v.exercise.id) ? "Desbloquear" : "Bloquear"}
                          label={
                            (bans.includes(v.exercise.id) ? "Desbloquear " : "Bloquear ") + v.exercise.name
                          }
                          go={() =>
                            void task(async () => {
                              const on = !bans.includes(v.exercise.id);
                              await training.blocks.set(v.exercise, on);
                              setNotice(
                                on
                                  ? "Bloqueado. Ele continua nesta ficha até você substituir ou remover."
                                  : "Exercício desbloqueado.",
                              );
                            })
                          }
                        />
                      )}
                      <Btn
                        danger
                        t="Remover"
                        go={() =>
                          ask("Remover " + v.exercise.name + " e as séries planejadas?", () =>
                            block({ exercises: omit(w.exercises, j) }),
                          )
                        }
                      />
                    </View>
                  </View>
                ))}
                <Btn t="Voltar à ficha" go={back} />
                <Btn
                  danger
                  t="Remover treino"
                  go={() =>
                    ask("Remover este treino da ficha e da semana?", () => {
                      change({ workouts: omit(plan.workouts, workoutIndex) });
                      go("editor");
                    })
                  }
                />
              </>
            )}
            {screen === "sets" && i && (
              <>
                <Text style={s.h}>{i.exercise.name}</Text>
                <Text style={s.muted}>
                  {i.exercise.tracking || "Métricas personalizadas"} · Valores planejados
                </Text>
                <View style={s.row}>
                  {i.sets.map((_, j) => (
                    <Btn
                      key={j}
                      t={String(j + 1)}
                      label={"Série " + (j + 1)}
                      on={seriesIndex === j}
                      go={() => setSeriesIndex(j)}
                    />
                  ))}
                  <Btn t="＋ Série" on={!t} off={i.sets.length >= 100} go={() => nextSet()} />
                </View>
                {t && (
                  <View style={s.card}>
                    <Text style={s.tag}>
                      SÉRIE {seriesIndex + 1} / {i.sets.length}
                    </Text>
                    <View style={s.row}>
                      {(Object.keys(kinds) as Target["kind"][]).map((kind) => (
                        <Btn key={kind} t={kinds[kind]} on={t.kind === kind} go={() => target({ kind })} />
                      ))}
                    </View>
                    {i.exercise.tracking !== "Carga e repetições" && (
                      <Btn
                        t="Peso corporal"
                        on={!!t.bodyweight}
                        go={() => target({ bodyweight: !t.bodyweight })}
                      />
                    )}
                    <View style={s.row}>
                      {metrics(i.exercise.tracking).filter(k=>advanced || !["rir","rpe","maxReps"].includes(k)).map((k) => (
                        <Field
                          key={k}
                          num
                          label={fields[k][0]}
                          max={10}
                          value={t[k]}
                          change={(x) => target({ [k]: x })}
                        />
                      ))}
                    </View>
                    {!!checkSet() && <Text style={{ color: c.red }}>{checkSet()}</Text>}
                    <Btn t={advanced ? "Ocultar detalhes" : "Opções da prescrição"} go={()=>setAdvanced(!advanced)}/>
                    {advanced && <Field label="Nota da série" value={t.notes} change={(notes) => target({ notes })} />}
                    <View style={s.row}>
                      <Btn t="Copiar série" off={i.sets.length >= 100} go={() => nextSet(true)} />
                      <Btn
                        t="Excluir série"
                        danger
                        go={() =>
                          ask("Remover esta série?", () => {
                            item({ sets: omit(i.sets, seriesIndex) });
                            setSeriesIndex(Math.max(0, seriesIndex - 1));
                          })
                        }
                      />
                    </View>
                  </View>
                )}
                <View style={s.card}>
                  <Field label="Notas do exercício" value={i.notes} change={(notes) => item({ notes })} />
                </View>
                <Btn
                  t="Substituir exercício"
                  go={() => {
                    setBlocked([]);
                    setChoices(undefined);
                    setReason("variation");
                    go("swap");
                  }}
                />
                <Btn t="Voltar ao treino" go={back} />
              </>
            )}
            {screen === "swap" && i && (
              <>
                <Text style={s.h}>{i.exercise.name}</Text>
                <Text style={s.tag}>MOTIVO DESTA TROCA</Text>
                <View style={s.row}>
                  {(Object.keys(reasons) as (keyof typeof reasons)[]).map((x) => (
                    <Btn
                      key={x}
                      t={reasons[x]}
                      on={reason === x}
                      go={() => {
                        setReason(x);
                        setChoices(undefined);
                        setBlocked([]);
                      }}
                    />
                  ))}
                </View>
                {reason === "discomfort" ? (
                  <Text style={s.text}>
                    Interrompa a atividade que causa desconforto e procure orientação profissional. Não é
                    possível garantir segurança com uma troca automática.
                  </Text>
                ) : (
                  <>
                    {["busy", "missing"].includes(reason) && (
                      <>
                        <Text style={s.muted}>Indisponível somente nesta busca</Text>
                        <View style={s.row}>
                          {i.exercise.equipment.map((k) => (
                            <Btn
                              t={k}
                              key={k}
                              on={blocked.includes(k)}
                              go={() => {
                                setChoices(undefined);
                                setBlocked(toggle(blocked, k));
                              }}
                            />
                          ))}
                        </View>
                      </>
                    )}
                    {!i.exercise.archivedAt && (
                      <Btn
                        t="Buscar alternativas"
                        on
                        off={["busy", "missing"].includes(reason) && !blocked.length}
                        go={() =>
                          void task(async () =>
                            setChoices(
                              await apiRequest<Option[]>(root + "/alternatives", {
                                token,
                                method: "POST",
                                body: { exerciseId: i.exercise.id, reason, blocked },
                              }),
                            ),
                          )
                        }
                      />
                    )}
                    {(i.exercise.archivedAt || choices?.length === 0) && (
                      <Text style={s.muted}>
                        Sem alternativas adequadas com os dados e filtros atuais. A escolha manual não passa
                        pelo ranking.
                      </Text>
                    )}
                    {choices?.map((x) => (
                      <View style={s.card} key={x.id}>
                        <Text style={s.tag}>{tiers[x.tier]}</Text>
                        <Text style={s.h}>{x.name}</Text>
                        <Text style={s.text}>
                          {x.equipment.join(" + ")} · {x.tracking}
                        </Text>
                        <Text style={s.muted}>{x.reasons.join(" · ")}</Text>
                        {!!x.differences.length && <Text style={s.muted}>{x.differences.join(" · ")}</Text>}
                        <Btn
                          t="Revisar troca"
                          go={() => void task(async () => swap(newItem(await loadDetail(token, x.id))))}
                        />
                      </View>
                    ))}
                    <Btn t="Escolher manualmente no catálogo" go={() => setPicker("manual")} />
                  </>
                )}
              </>
            )}
            {screen === "summary" && (
              <>
                <Text style={s.title}>{plan.name || "Ficha sem nome"}</Text>
                <View style={s.card}>
                  <Text style={s.tag}>PLANEJAMENTO</Text>
                  <Text style={s.h}>
                    Dias · {stats.days} / Séries por semana · {stats.weekly}
                  </Text>
                  <Text style={s.muted}>
                    Exercícios na ficha · {stats.count} / Séries · {stats.sets}
                  </Text>
                  <Text style={s.text}>
                    {stats.duration != null
                      ? "Estimativa semanal de " +
                        Math.ceil(stats.duration / 60) +
                        " min, somando execução e descanso de cada série, sem transições."
                      : "Para estimar a duração, informe execução e descanso em todas as séries agendadas."}
                  </Text>
                </View>
                {orderedBlocks(plan.workouts).map((v, j) => (
                  <View key={j} style={{ gap: 4 }}>
                    <Text style={s.text}>
                      {v.name} · {v.weekdays.map((d) => days[d - 1]).join(", ") || "Sem dias"}
                    </Text>
                    {!!profile.minutes && <Text style={s.muted}>{timeNote(v, profile.minutes)}</Text>}
                  </View>
                ))}
                <Text style={s.tag}>DISTRIBUIÇÃO SEMANAL</Text>
                {[...stats.groups].map(([key, g]) => (
                  <View key={key} style={s.card}>
                    <Text style={s.h}>{key}</Text>
                    <Text style={s.muted}>
                      {g.direct} séries diretas · {g.days.size} dias de foco direto · {g.secondary}{" "}
                      participações secundárias
                    </Text>
                  </View>
                ))}
                <Text style={s.muted}>
                  Inclui aquecimento. Participações secundárias não entram no total direto.
                </Text>
              </>
            )}

            {screen === "prefs" && (
              <>
                <Text style={s.muted}>
                  Aplicadas às sugestões após salvar. Bloqueios e rejeições têm prioridade sobre estrelas.
                  Gerencie favoritos pela estrela no catálogo.
                </Text>
                <Btn t="＋ Escolher no catálogo" on go={() => setPicker("prefs")} />
                {pref.entries.map((v, j) => {
                  const edit = (patch: Partial<Entry>) =>
                    update({ entries: replace(pref.entries, j, { ...v, ...patch }) });
                  return (
                    <View key={v.exerciseId} style={s.card}>
                      <Text style={s.h}>{v.name}</Text>
                      <View style={s.row}>
                        {(Object.keys(preference) as Entry["kind"][]).map((k) => (
                          <Btn t={preference[k]} key={k} on={v.kind === k} go={() => edit({ kind: k })} />
                        ))}
                      </View>
                      <Text style={s.muted}>Motivo opcional</Text>
                      <View style={s.row}>
                        {Object.entries({
                          dislike: "Não gosto",
                          variation: "Variação",
                          equipment: "Equipamento",
                          other: "Outro",
                        }).map(([key, label]) => (
                          <Btn
                            key={key}
                            t={label}
                            on={v.reason === key}
                            go={() => edit({ reason: v.reason === key ? null : key })}
                          />
                        ))}
                      </View>
                      <Btn
                        danger
                        t="Remover preferência"
                        go={() =>
                          ask("Remover esta preferência?", () => update({ entries: omit(pref.entries, j) }))
                        }
                      />
                    </View>
                  );
                })}
                <Text style={s.tag}>EXPERIÊNCIA MÁXIMA NAS SUGESTÕES</Text>
                <View style={s.row}>
                  {opts.difficulty?.map((x) => (
                    <Btn
                      key={x}
                      t={x}
                      on={pref.experience === x}
                      go={() => update({ experience: pref.experience === x ? null : x })}
                    />
                  ))}
                </View>
                <Text style={s.tag}>EQUIPAMENTOS DISPONÍVEIS</Text>
                <Btn
                  t={pref.equipment === null ? "Configurar equipamentos" : "Remover filtro de equipamentos"}
                  go={() => update({ equipment: pref.equipment === null ? [] : null })}
                />
                {pref.equipment !== null && (
                  <>
                    <Text style={s.muted}>Peso corporal sempre disponível. Selecione também os apoios.</Text>
                    <View style={s.row}>
                      {opts.equipment
                        ?.filter((x) => x !== "Peso corporal")
                        .map((x) => (
                          <Btn
                            t={x}
                            key={x}
                            on={pref.equipment?.includes(x)}
                            go={() => update({ equipment: toggle(pref.equipment ?? [], x) })}
                          />
                        ))}
                    </View>
                  </>
                )}
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView></SafeAreaProvider>
      {picker && (
        <ExerciseCatalog
          token={token}
          action={
            picker === "prefs"
              ? "Configurar preferências"
              : picker === "manual"
                ? "Revisar troca"
                : "Adicionar ao treino"
          }
          blocks={picker === "prefs" ? undefined : training.blocks}
          onClose={() => setPicker(undefined)}
          onAdd={async (_, rows) => select(rows.map(newItem))}
        />
      )}
    </Modal>
  );
}

export { Btn, Field, s, reasons, tiers };
