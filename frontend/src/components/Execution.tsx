import { analyze, combine, type Session } from "../utils/analysis";
import {SafeAreaProvider,SafeAreaView} from "react-native-safe-area-context";
import { Voice } from "./Voice";
import { applySpeech } from "../utils/voice";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  ScrollView,
  Text,
  View,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { randomUUID as uuid } from "expo-crypto";
import { Btn, Field, s, reasons, tiers } from "./PlanEditor";
import { ExerciseCatalog } from "./ExerciseCatalog";
import { colors as c } from "../theme";
import { apiRequest } from "../services/api";
import { getExerciseProgression } from "../services/workouts";
import { loadDetail } from "../services/catalog";
import { notify, defaultSettings, permitAlerts, type TrainingService } from "../services/training";
import {
  move,
  metrics,
  numbers,
  fields,
  kinds,
  days,
  type Metric,
  type Option,
  type Plan,
  type Target,
  type Block,
  type Move,
} from "../utils/plans";
import {
  begin,
  startPlan,
  exercise,
  elapsed,
  formatTime,
  hold,
  left,
  adjust,
  pause,
  stopRest,
  totals,
  remainingLabel,
  inputKey,
  unsavedInputs,
  clock,
  swap,
  complete,
  type Cache,
  type Data,
  type Run,
  type Exercise,
  type Row,
} from "../utils/execution";
import {
  afterWorkout,
  backToPlan,
  outdated,
  rowFor,
  todayState,
  applyToday,
} from "../utils/progression";
import { LoadSuggestion } from "./LoadSuggestion";
import type { Workout } from "../types/workouts";
const label = (d: Data) =>
  [
    kinds[d.kind] || "Trabalho",
    d.bodyweight ? "Peso corporal" : "",
    ...(Object.keys(fields) as Metric[]).filter((k) => d[k] != null).map((k) => fields[k][0] + " " + d[k]),
    d.notes,
  ]
    .filter(Boolean)
    .join(" · ");
function form(d: Data): Target {
  return {
    kind: d.kind ?? "work",
    notes: d.notes ?? "",
    bodyweight: !!d.bodyweight,
    ...Object.fromEntries(
      (Object.keys(fields) as Metric[]).filter((k) => d[k] != null).map((k) => [k, String(d[k])]),
    ),
  };
}
export const fromPlan = (plan: Plan, w: Block) => startPlan(plan, w, uuid, numbers);
const readTime = clock(Date.now(), performance.now());
const now = () => readTime(Date.now(), performance.now()).now;
function Timer({ r, stop }: { r: Run; stop: () => void }) {
  const [time, tick] = useState(now);
  useEffect(() => {
    if (r.ended) return;
    const interval = setInterval(() => tick(now()), 1000);
    return () => clearInterval(interval);
  }, [r.ended]);
  const { total, active } = elapsed(r, time);
  const remaining = r.rest ? left(r.rest, time) : 0;
  useEffect(() => {
    if (r.rest && remaining === 0) stop();
  }, [remaining, r.rest]);
  return (
    <View style={{ gap: 4 }}>
      <Text style={s.h}>
        {r.ended ? "Concluído" : r.paused ? "Pausado" : "Ativo"} {formatTime(active)} · Total {formatTime(total)}
      </Text>
      {r.rest && <View style={{gap: 6}}>
        <Text style={[s.title, { color: c.green }]}>Descanso {formatTime(remaining)}</Text>
        <View accessible={false} style={{height: 5, backgroundColor:c.border, borderRadius:3}}>
          <View style={{height:5, borderRadius:3, backgroundColor:c.green,
            width: `${Math.min(100, 100 * remaining / Math.max(1, r.rest.end-r.rest.start))}%`}}/>
        </View>
      </View>}
      {(time < r.started || readTime(Date.now(), performance.now()).drift) && (
        <Text style={{ color: c.orange }}>Confira a hora do aparelho. A duração pode estar incorreta.</Text>
      )}
    </View>
  );
}
export function Execution({
  training: db,
  token,
  initial,
  close,
  online,
}: {
  training: TrainingService;
  token: string;
  initial?: string;
  close: () => void;
  online: Workout[];
}) {
  const [id, select] = useState(initial),
    [index, setIndex] = useState(0),
    [name, setName] = useState("Treino avulso");
  const [error, fail] = useState(""),
    [busy, setBusy] = useState(false),
    [version, refresh] = useState(0);
  const bans = db.blocks.read();
  const [confirm, ask] = useState<{ message: string; go: () => void }>(),
    [library, setLibrary] = useState(false),
    [picker, pick] = useState(false),
    [search, find] = useState("");
  const [settings, configure] = useState(
    () => db.read<typeof defaultSettings>("settings") ?? defaultSettings,
  );
  const [showSettings, settingsOpen] = useState(false),
    [summary, review] = useState(false);
  const [editor, edit] = useState<{ index: number; planned: boolean; value: Target } | null>(null);
  const [focused, setFocused] = useState(true);
  const [advanced, setAdvanced] = useState(false);
  const [reason, why] = useState<keyof typeof reasons>(),
    [blocked, block] = useState<string[]>([]),
    [options, choices] = useState<Option[]>();
  const [comparison, compare] = useState<{
    remote: Run;
    revision: number;
    local: import("../utils/execution").Local;
  }>();
  const [previousSets, prior] = useState<{ itemId: string; rows: Data[] } | null>(null);
  const [cache, setCache] = useState(() => db.read<Cache>("cache"));
  const locals = useMemo(() => db.list(), [db, version]);
  const session = locals.find((x) => x.run.id === id),
    r = session?.run,
    item = r?.items[index],
    open = locals.find((x) => !x.run.ended);
  const history = previousSets && previousSets.itemId === item?.id ? previousSets.rows : null;
  const stats = useMemo(() => (r ? totals(r) : null), [r]);
  const personalBests = useMemo(() => {
    if (!r?.ended) return null;
    const history = db.read<{ids:string[]}>("history6");
    if (!history) return null;
    const downloaded = history.ids.map(id=>db.read<Session>("closed:"+id)).filter((s):s is Session=>s!==null);
    return analyze(combine(downloaded, locals)).records.filter(record=>record.session.run.id===r.id);
  }, [db, locals, r]);
  const planId = r?.source?.planId;
  const loads = useMemo(() => (planId ? db.loads.read(planId) : null), [db, planId, version]);
  const ended = !!r?.ended;
  useEffect(() => {
    // Offline, the suggestions already on this device remain available.
    if (planId) void db.loads.refresh(planId).catch(() => {});
  }, [db, planId, ended]);
  const lock = useRef(false);
  const scroll = useRef<ScrollView>(null);
  const top = () => scroll.current?.scrollTo({ y: 0, animated: false });
  useEffect(() => db.listen(() => refresh((v) => v + 1)), [db]);
  useEffect(() => db.view(), [db]);
  useEffect(() => {
    prior(null);
    edit(null);
    why(undefined);
    setLibrary(false);
  }, [item?.id]);
  useEffect(() => {
    if (!r || r.ended) return;
    const rest = r.rest;
    void notify(settings.alerts && rest?.paused === null ? rest.end : undefined, settings.sound).catch((e) =>
      fail(e.message),
    );
  }, [id, r?.rest?.end, r?.rest?.paused, settings.alerts, settings.sound, r?.ended]);
  function safe(fn: () => void) {
    try {
      fail("");
      fn();
    } catch (e) {
      fail((e as Error).message);
    }
  }
  async function task(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function show(key?: string) {
    compare(undefined);
    select(key);
    setIndex(0);
    review(false);
    setLibrary(false);
    edit(null);
    why(undefined);
    settingsOpen(false);
    fail("");
    top();
  }
  function back() {
    if (busy) return;
    if (confirm) {
      ask(undefined);
      return;
    }
    if (editor) {
      ask({
        message: "Descartar a edição desta série?",
        go: () => {
          db.write(draftKey, null);
          edit(null);
          top();
        },
      });
      return;
    }
    if (reason) {
      why(undefined);
      return;
    }
    if (library) {
      setLibrary(false);
      return;
    }
    if (summary) {
      review(false);
      return;
    }
    if (r) {
      show();
      return;
    }
    close();
  }
  function change(next: Run) {
    if (!r || r.ended) return;
    const current = db.get(r.id);
    if (
      !current ||
      (current.revision !== session?.revision && JSON.stringify(current.run) !== JSON.stringify(r))
    )
      throw Error("Dados atualizados. Reabra a sessão.");
    if (next.items.length > 150 || next.items.flatMap((x) => x.sets).length > 2000)
      throw Error("Limite da sessão atingido.");
    db.record(next);
  }
  function update(patch: Partial<Exercise>) {
    change({ ...r!, items: r!.items.map((v, j) => (j === index ? { ...v, ...patch } : v)) });
  }
  function start(run: Run) {
    safe(() => {
      if (open) {
        show(open.run.id);
        return;
      }
      db.record(run);
      show(run.id);
    });
  }
  function append(rows: Move[]) {
    if (!r || !rows.length) return;
    change({ ...r, items: [...r.items, ...rows.map((x) => exercise(x, uuid()))] });
    setIndex(r.items.length);
    pick(false);
    setLibrary(false);
    top();
  }
  function beginEdit(j: number, planned = false, data?: Data) {
    setAdvanced(false);
    if (j >= 100) {
      fail("Limite de 100 séries.");
      return;
    }
    const d = data ?? (planned ? item?.targets[j] : item?.sets[j]?.data);
    edit({
      index: j,
      planned,
      value: d
        ? form(d)
        : {
            kind: item?.targets[j]?.kind ?? "work",
            bodyweight: !!item?.mode?.match(/corporal|adicional|Assistência/),
          },
    });
    top();
  }
  function saveRow(done: boolean) {
    if (!editor || !r || !item) return;
    const data = numbers(editor.value, item.mode);
    const j = editor.index;
    if (editor.planned) {
      const targets = item.targets.slice();
      targets[j] = data;
      update({ targets });
    } else {
      if (done && !complete(data, item.mode))
        throw Error("Complete os valores realizados da modalidade antes de concluir.");
      const sets = item.sets.slice(),
        previous = sets[j];
      if (!previous && j >= 100) throw Error("Limite atingido.");
      const row = { id: previous?.id ?? uuid(), done, data };
      sets[j] = row;
      let next = { ...r, items: r.items.map((v, k) => (index === k ? { ...v, sets } : v)) };
      if (!done && r.rest?.set === row.id) next = { ...next, rest: null };
      const seconds = item.targets[j]?.restSeconds ?? settings.seconds;
      if (done && !previous?.done && settings.auto && seconds > 0) {
        const time = now();
        next = {
          ...stopRest(next, time),
          rest: {
            start: time,
            end: time + seconds * 1000,
            held: 0,
            left: null,
            paused: null,
            item: item.id,
            set: row.id,
          },
        };
      }
      change(next);
    }
    db.write(draftKey, null);
    edit(null);
    top();
  }
  function settingsChange(patch: Partial<typeof settings>) {
    const value = { ...settings, ...patch };
    db.write("settings", value);
    configure(value);
  }
  function finish() {
    if (!r) return;
    const time = now();
    if (time < r.started) throw Error("Corrija a hora antes de finalizar.");
    const closed = stopRest(r.paused ? pause(r, time) : r, time);
    change({
      ...closed,
      ended: time,
      items: closed.items.map((i) => (i.sets.some((s) => s.done) ? i : { ...i, skipped: true })),
    });
    void notify().catch(() => fail("Confira os alertas do dispositivo."));
    review(false);
    top();
  }
  function repeat(old: Run) {
    start(
      begin(
        uuid(),
        old.name,
        old.items.filter((x) => !x.skipped).map((x) => ({ ...x, id: uuid(), sets: [], replaces: undefined })),
        now(),
        undefined,
        old.notes,
      ),
    );
  }
  function past() {
    if (!item) return;
    const key = "last:" + item.exerciseId;
    const local = locals.find(
      (y) =>
        y.run.ended &&
        y.run.items.some((i) => i.exerciseId === item.exerciseId && i.sets.some((s) => s.done)),
    );
    const last = local?.run.items
      .filter((i) => i.exerciseId === item.exerciseId)
      .flatMap((i) => i.sets.filter((s) => s.done).map((s) => s.data));
    prior({ itemId: item.id, rows: last ?? db.read<Data[]>(key) ?? [] });
    void task(async () => {
      const result = await getExerciseProgression(token, item.exerciseId);
      const previous = result.sessions.at(-1);
      if (previous && (!local || Date.parse(previous.performedAt) >= (local.run.ended ?? 0))) {
        const rows = previous.sets as unknown as Data[];
        db.write(key, rows);
        prior({ itemId: item.id, rows });
      }
    });
  }
  type Spot = NonNullable<ReturnType<typeof rowFor>>;
  function suggestion(spot: Spot, of: Exercise, open: boolean) {
    if (!r || loads?.status !== "ready" || db.loads.refused(spot)) return null;
    const { row, workoutId } = spot;
    const keys = Object.keys(row.options[0]?.set ?? row.saved?.after ?? {}) as Metric[];
    return (
      <LoadSuggestion
        key={JSON.stringify([of.id, row])}
        row={row}
        mode={of.mode}
        name={open ? undefined : of.name}
        notice={loads.notice}
        today={
          open && keys.length
            ? {
                ...todayState(r, of, keys),
                use: (values) => change(applyToday(r, of.id, values)),
                back: () => change(backToPlan(r, of.id, keys)),
              }
            : undefined
        }
        busy={busy}
        actions={{
          save: (kind, values) => db.loads.save(spot, kind, values),
          undo: () => db.loads.undo(spot),
          step: (value) => db.loads.step(spot.planId, row.exerciseId, value),
          refuse: () => db.loads.refuse({ workoutId, row }),
        }}
        ask={ask}
        run={(fn) => void task(fn)}
        safe={safe}
      />
    );
  }
  const spot = r && item && !r.ended ? rowFor(loads, r, item) : null;
  const next = useMemo(() => (r?.ended ? afterWorkout(loads, r, locals) : null), [loads, r, locals]);
  const showing = summary || !!r?.ended;
  const today = new Date().getDay() || 7;
  const normalized = (x: string) =>
    x
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const found = library
    ? cache?.moves
        .filter((x) => normalized(x.name + " " + x.muscleGroup).includes(normalized(search)))
        .slice(0, 25)
    : undefined;
  const selected = editor?.value;
  const draftKey = item && r ? inputKey(r, item) : "";
  useEffect(() => {
    if (!draftKey || !editor) return;
    try {
      db.write(draftKey, editor);
    } catch {
      fail("Edição sem cópia local. Confira o espaço disponível.");
    }
  }, [editor, draftKey]);
  const draft = useMemo(
    () => (!editor && draftKey ? db.read<NonNullable<typeof editor>>(draftKey) : null),
    [draftKey, editor],
  );
  const unsaved = useMemo(
    () => (r && summary && !r.ended ? unsavedInputs(r, db.read) : []),
    [db, r, summary],
  );

  const setField = (patch: Partial<Target>) =>
    edit(editor && { ...editor, value: { ...editor.value, ...patch } });
  return (
    <Modal visible onRequestClose={back} animationType="slide">
      <SafeAreaProvider><SafeAreaView style={s.root}>
        <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={s.bar}>
            <View style={s.row}>
              <Btn t="‹" label="Voltar" go={back} />
              <View style={s.grow}>
                <Text style={s.tag}>
                  FIT SPHERE / {r?.ended ? "FINALIZADO" : r ? "EM TREINO" : "EXECUÇÃO"}
                </Text>
                <Text accessibilityRole="header" style={s.h}>
                  {r?.name ?? "Treinar agora"}
                </Text>
              </View>
              {busy && <ActivityIndicator color={c.green} />}
            </View>
            {r && (
              <Text accessibilityLiveRegion="polite" style={s.muted}>
                {session?.conflict
                  ? "Conflito · cópia local preservada"
                  : session?.pending.length
                    ? "Salvo aqui · envio pendente"
                    : "Sincronizado"}{" "}
                · {stats?.count} {stats?.count === 1 ? "série concluída" : "séries concluídas"} ·{" "}
                {stats && remainingLabel(stats, !!r.ended)}
              </Text>
            )}
            {!!error && (
              <Text accessibilityRole="alert" style={{ color: c.red }}>
                {error}
              </Text>
            )}
            {confirm && (
              <View style={s.card}>
                <Text style={s.text}>{confirm.message}</Text>
                <View style={s.row}>
                  <Btn t="Cancelar" go={() => ask(undefined)} />
                  <Btn
                    t="Confirmar"
                    on
                    go={() => {
                      ask(undefined);
                      safe(confirm.go);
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
            {!!db.status() && <Text style={{ color: c.orange }}>Sincronização pendente · {db.status()}</Text>}
            {!!session?.conflict && (
              <View style={s.card}>
                <Text style={s.text}>
                  {session.conflict} · Sem substituição automática. Compare com a versão remota antes de
                  resolver.
                </Text>
                <Btn
                  t="Consultar versão remota"
                  go={() =>
                    void task(async () => {
                      const remote = await apiRequest<Workout>("/api/v1/workouts/" + id, { token });
                      if (remote.execution && remote.revision && remote.execution.id === id)
                        compare({ remote: remote.execution, revision: remote.revision, local: session });
                      fail(
                        "Servidor · versão " +
                          remote.revision +
                          " · " +
                          (remote.execution ? totals(remote.execution).count : 0) +
                          " séries concluídas. Cópia local mantida.",
                      );
                    })
                  }
                />
                {comparison && comparison.remote.id === r?.id && (
                  <>
                    {[comparison.local.run, comparison.remote].map((v, n) => (
                      <View key={n}>
                        <Text style={s.tag}>
                          {n ? "Servidor" : "Aparelho"} · {v.ended ? "Encerrado" : "Aberto"}
                        </Text>
                        <Text style={s.text}>{v.notes}</Text>
                        {v.items.map((i) => (
                          <Text key={i.id} style={s.muted}>
                            {i.name} · {i.notes} ·{" "}
                            {i.sets.map((a) => (a.done ? "✓ " : "Pendente ") + label(a.data)).join(" / ")}
                          </Text>
                        ))}
                      </View>
                    ))}
                    <Btn
                      t="Usar versão do servidor"
                      go={() =>
                        ask({
                          message:
                            "Arquivar a versão local com suas operações, sem enviá-las, e adotar a versão consultada? A cópia poderá ser lida em Treinar agora.",
                          go: () => {
                            db.resolve(comparison.remote, comparison.revision, comparison.local);
                            show();
                          },
                        })
                      }
                    />
                  </>
                )}
              </View>
            )}
            {!r && (
              <>
                {db.archives().map((v, n) => (
                  <View key={n} style={s.card}>
                    <Text style={s.tag}>Cópia local de conflito · sem envio</Text>
                    <Text style={s.h}>
                      {v.run.name} · {new Date(v.run.started).toLocaleString("pt-BR")}
                    </Text>
                    <Text style={s.muted}>{v.run.notes}</Text>
                    {v.run.items.map((i) => (
                      <Text key={i.id} style={s.text}>
                        {i.name} · {i.notes} ·{" "}
                        {i.sets.map((a) => (a.done ? "✓ " : "Pendente ") + label(a.data)).join(" / ")}
                      </Text>
                    ))}
                  </View>
                ))}
                {open && (
                  <View style={s.card}>
                    <Text style={s.tag}>CONTINUAR TREINO</Text>
                    <Text style={s.title}>{open.run.name}</Text>
                    <Btn t="Retomar sessão" on go={() => show(open.run.id)} />
                    <Btn
                      t="Revisar e encerrar"
                      go={() => {
                        show(open.run.id);
                        review(true);
                      }}
                    />
                  </View>
                )}
                <View style={s.card}>
                  <Text style={s.tag}>NESTE APARELHO</Text>
                  <Text style={s.muted}>
                    {cache
                      ? cache.moves.length + " exercícios disponíveis nesta conta · " + new Date(cache.at).toLocaleString("pt-BR")
                      : "Baixe as fichas e o catálogo antes de ficar sem internet."}
                  </Text>
                  <Btn
                    t={cache ? "Atualizar dados offline" : "Preparar para uso offline"}
                    go={() =>
                      void task(async () => {
                        setCache(await db.download());
                      })
                    }
                  />
                  <Btn
                    t={"Sincronizar · " + locals.filter((x) => x.pending.length).length + " pendentes"}
                    go={() => void task(() => db.flush(true))}
                  />
                </View>
                {!open && (
                  <>
                    <View style={s.card}>
                      <Field label="Nome do treino avulso" max={120} value={name} change={setName} />
                      <Btn
                        t="Iniciar avulso"
                        off={!name.trim()}
                        on
                        go={() => start(begin(uuid(), name.trim(), [], now()))}
                      />
                    </View>
                    {cache?.plans
                      .slice()
                      .sort((a, b) => Number(!!b.active) - Number(!!a.active))
                      .map((p) => (
                        <View style={s.card} key={p.id}>
                          <Text style={s.tag}>{p.active ? "FICHA ATIVA" : "FICHA LOCAL"}</Text>
                          <Text style={s.h}>{p.name}</Text>
                          {p.workouts.map((w) => (
                            <View key={w.id} style={{ gap: 6 }}>
                              <Text style={s.text}>
                                {w.name} · {w.weekdays.map((d) => days[d - 1]).join(" / ") || "Livre"}
                              </Text>
                              <Text style={s.muted}>
                                {w.exercises.map((i) => i.exercise.name).join(" · ")}
                              </Text>
                              <Btn
                                t={w.weekdays.includes(today) ? "Iniciar hoje" : "Iniciar " + w.name}
                                on={w.weekdays.includes(today)}
                                off={!w.exercises.length}
                                go={() => safe(() => start(fromPlan(p, w)))}
                              />
                            </View>
                          ))}
                        </View>
                      ))}
                  </>
                )}
                {!open &&
                  online
                    .filter((w) => !w.execution && w.finishedAt && w.exercises.length)
                    .map((w) => (
                      <Btn
                        key={w.id}
                        t={"Repetir sessão anterior · " + w.name}
                        go={() =>
                          void task(async () => {
                            const items: Exercise[] = [];
                            for (const old of w.exercises) {
                              const move =
                                cache?.moves.find((m) => m.id === old.exerciseId) ??
                                (await loadDetail(token, old.exerciseId));
                              items.push({ ...exercise(move, uuid()), notes: old.notes ?? "" });
                            }
                            start(begin(uuid(), w.name, items, now()));
                          })
                        }
                      />
                    ))}
                {locals
                  .filter((x) => x.run.ended || x.run.id !== open?.run.id)
                  .map((x) => (
                    <View style={s.card} key={x.run.id}>
                      <Text style={s.h}>{x.run.name}</Text>
                      <Text style={s.muted}>
                        {new Date(x.run.started).toLocaleString("pt-BR")} ·{" "}
                        {x.conflict ? "Conflito" : x.pending.length ? "Pendente" : "Sincronizado"}
                      </Text>
                      <View style={s.row}>
                        <Btn t={x.run.ended ? "Resumo" : "Retomar"} go={() => show(x.run.id)} />
                        {!open && <Btn t="Repetir" go={() => repeat(x.run)} />}
                      </View>
                    </View>
                  ))}
              </>
            )}
            {r && stats && (
              <>
                <Timer r={r} stop={() => safe(() => change(stopRest(r, now())))} />
                {showing ? (
                  <>
                    <View style={s.card}>
                      <Text style={s.tag}>RESUMO DA SESSÃO</Text>
                      <Text style={s.h}>
                        {stats.exercises}{" "}
                        {stats.exercises === 1 ? "exercício realizado" : "exercícios realizados"} ·{" "}
                        {stats.count} {stats.count === 1 ? "série" : "séries"}
                      </Text>
                      <Text style={s.text}>
                        {remainingLabel(stats, true)} / Repetições · {stats.reps}
                      </Text>
                      <Text style={s.text}>
                        Volume externo total (inclui aquecimento) ·{" "}
                        {stats.volume === null
                          ? "não calculável"
                          : stats.volume.toLocaleString("pt-BR", {maximumFractionDigits:2}) + " kg"}
                      </Text>
                      <Text style={s.muted}>Trabalho · {stats.workVolume == null ? "sem volume calculável" : stats.workVolume.toLocaleString("pt-BR")+" kg"}</Text>
                      <Text style={s.muted}>Aquecimento · {stats.warmupVolume == null ? "sem volume calculável" : stats.warmupVolume.toLocaleString("pt-BR")+" kg"}. Excluído do volume em Evolução.</Text>
                      {personalBests?.map(record=><Text key={JSON.stringify([record.exercise,record.label,record.unit])} style={s.text}>Recorde no histórico disponível · {record.name} · {record.label} · {record.value.toLocaleString("pt-BR")} {record.unit}</Text>)}
                      <Text style={s.muted}>Trocas temporárias · {stats.swaps}</Text>
                      <Text style={s.muted}>{r.notes || "Sem observações"}</Text>
                    </View>
                    {next?.known && (next.waiting || next.rows.length > 0) && (
                      <>
                        <Text style={s.h}>Para o próximo treino</Text>
                        {next.waiting && (
                          <Text style={s.muted}>As sugestões aparecem depois que este treino chegar ao servidor.</Text>
                        )}
                        {next.rows.map((x) => suggestion(x, x.item, false))}
                      </>
                    )}
                    {unsaved.map((j) => (
                      <View style={s.card} key={r.items[j].id}>
                        <Text style={{ color: c.orange }}>
                          Série não salva em {r.items[j].name}. Ela ainda não faz parte do treino.
                        </Text>
                        <Btn
                          t="Ir para a série não salva"
                          go={() => {
                            review(false);
                            setIndex(j);
                            top();
                          }}
                        />
                      </View>
                    ))}
                    {!r.ended && (
                      <Btn
                        t="Finalizar sessão"
                        on
                        go={() =>
                          ask({
                            message:
                              "Encerrar com " +
                              stats.count +
                              (stats.count === 1 ? " série concluída?" : " séries concluídas?") +
                              (stats.missing || stats.untouched
                                ? " Pendências: " + remainingLabel(stats, true) + "."
                                : "") +
                              (unsaved.length
                                ? " Série não salva em " +
                                  unsaved.map((j) => r.items[j].name).join(", ") +
                                  " ficará fora do treino."
                                : "") +
                              " O registro ficará bloqueado.",
                            go: finish,
                          })
                        }
                      />
                    )}
                    {r.items.map((x) => (
                      <View style={s.card} key={x.id}>
                        <Text style={s.h}>
                          {x.name}
                          {x.skipped ? " · Pulado" : ""}
                        </Text>
                        {x.replaces && (
                          <Text style={s.muted}>
                            Substituiu {r.items.find((v) => v.id === x.replaces)?.name}
                          </Text>
                        )}
                        <Text style={s.muted}>{x.notes}</Text>
                        {x.sets.map((v) => (
                          <Text style={s.text} key={v.id}>
                            {v.done ? "Concluída" : "Pendente"} · {label(v.data)}
                          </Text>
                        ))}
                      </View>
                    ))}
                    <Btn t="Voltar" go={back} />
                  </>
                ) : (
                  <>
                    {r.rest && (
                      <View style={s.row}>
                        <Btn
                          t="−15 s"
                          go={() => safe(() => change({ ...r, rest: adjust(r.rest!, -15000, now()) }))}
                        />
                        <Btn
                          t="+15 s"
                          go={() => safe(() => change({ ...r, rest: adjust(r.rest!, 15000, now()) }))}
                        />
                        <Btn
                          t={r.rest.paused ? "Retomar descanso" : "Pausar descanso"}
                          go={() => safe(() => change({ ...r, rest: hold(r.rest!, now()) }))}
                        />
                        <Btn t="Encerrar descanso" go={() => safe(() => change(stopRest(r, now())))} />
                      </View>
                    )}
                    {editor && selected && item ? (
                      <View style={s.card}>
                        <Text style={s.tag}>
                          {editor.planned ? "META DA SESSÃO" : "REALIZADO"} / {editor.index + 1}
                        </Text>
                        <Text style={s.h}>{item.name}</Text>
                        <View style={s.row}>
                          {(Object.keys(kinds) as Target["kind"][]).map((k) => (
                            <Btn
                              key={k}
                              t={kinds[k]}
                              on={selected.kind === k}
                              go={() => setField({ kind: k })}
                            />
                          ))}
                        </View>
                        {item.mode !== "Carga e repetições" && (
                          <Btn
                            t="Peso corporal"
                            on={!!selected.bodyweight}
                            go={() => setField({ bodyweight: !selected.bodyweight })}
                          />
                        )}
                        <View style={s.row}>
                          {metrics(item.mode)
                            .filter((k) => (editor.planned || k !== "maxReps") &&
                              (advanced || !["rir","rpe","maxReps"].includes(k)))
                            .map((k) => (
                              <Field
                                key={k}
                                num
                                max={10}
                                label={fields[k][0]}
                                value={selected[k]}
                                change={(v) => setField({ [k]: v })}
                              />
                            ))}
                        </View>
                        {!editor.planned && (
                          <Voice
                            confirm={(cmd) =>
                              safe(() => {
                                if (cmd.finish) {
                                  saveRow(true);
                                  return;
                                }
                                if (
                                  Object.keys(cmd.changes).some(
                                    (k) => !metrics(item.mode).includes(k as Metric),
                                  )
                                )
                                  throw Error("Comando incompatível com a modalidade.");
                                setField(applySpeech(selected, cmd, true));
                              })
                            }
                          />
                        )}
                        <Btn t={advanced ? "Ocultar detalhes da série" : "Opções da série"} go={()=>setAdvanced(!advanced)}/>
                        {advanced && <Field
                          label="Notas da série"
                          value={selected.notes}
                          change={(v) => setField({ notes: v })}
                        />}
                        {editor.planned ? (
                          <Btn t="Salvar meta temporária" on go={() => safe(() => saveRow(false))} />
                        ) : (
                          <>
                            <Btn t="Concluir série" on go={() => safe(() => saveRow(true))} />
                            <Btn
                              t={item.sets[editor.index]?.done ? "Desmarcar e salvar" : "Salvar sem concluir"}
                              go={() => safe(() => saveRow(false))}
                            />
                          </>
                        )}
                        <Btn t="Cancelar" go={back} />
                      </View>
                    ) : reason && item ? (
                      <View style={s.card}>
                        <Text style={s.h}>Trocar só nesta sessão</Text>
                        <Text style={s.muted}>
                          A ficha e as séries já registradas serão preservadas. Sugestões exigem internet.
                        </Text>
                        <View style={s.row}>
                          {(Object.keys(reasons) as (keyof typeof reasons)[]).map((x) => (
                            <Btn
                              key={x}
                              t={reasons[x]}
                              off={busy}
                              on={reason === x}
                              go={() => {
                                why(x);
                                block([]);
                                choices(undefined);
                              }}
                            />
                          ))}
                        </View>
                        {reason === "discomfort" ? (
                          <Text style={s.text}>
                            Interrompa a atividade que causa desconforto e procure avaliação profissional. Uma
                            troca não garante segurança.
                          </Text>
                        ) : (
                          <>
                            {["busy", "missing"].includes(reason) && (
                              <View style={s.row}>
                                {item.equipment.map((x) => (
                                  <Btn
                                    key={x}
                                    t={x}
                                    off={busy}
                                    on={blocked.includes(x)}
                                    go={() => {
                                      block(
                                        blocked.includes(x)
                                          ? blocked.filter((y) => y !== x)
                                          : [...blocked, x],
                                      );
                                      choices(undefined);
                                    }}
                                  />
                                ))}
                              </View>
                            )}
                            <Btn
                              t="Buscar alternativas"
                              on
                              off={["busy", "missing"].includes(reason) && !blocked.length}
                              go={() =>
                                void task(async () =>
                                  choices(
                                    await apiRequest<Option[]>("/api/v1/plans/alternatives", {
                                      token,
                                      method: "POST",
                                      body: { exerciseId: item.exerciseId, reason, blocked },
                                    }),
                                  ),
                                )
                              }
                            />
                            {options?.length === 0 && (
                              <Text style={s.muted}>
                                Nenhuma alternativa classificada. Você pode pular e adicionar outro exercício
                                manualmente.
                              </Text>
                            )}
                            {options?.map((x) => (
                              <View key={x.id} style={s.card}>
                                <Text style={s.tag}>{tiers[x.tier]}</Text>
                                <Text style={s.h}>{x.name}</Text>
                                <Text style={s.muted}>
                                  {x.equipment.join(" + ")} · {[...x.reasons, ...x.differences].join(" · ")}
                                </Text>
                                <Btn
                                  t="Trocar nesta sessão"
                                  go={() =>
                                    ask({
                                      message:
                                        "Trocar por " +
                                        x.name +
                                        " sem copiar a carga? Revise as metas do novo exercício.",
                                      go: () =>
                                        void task(async () => {
                                          const replacement = exercise(await loadDetail(token, x.id), uuid());
                                          change(swap(db.get(r.id)!.run, index, replacement));
                                          why(undefined);
                                          setIndex(index + 1);
                                          top();
                                        }),
                                    })
                                  }
                                />
                              </View>
                            ))}
                          </>
                        )}
                        <Btn t="Cancelar troca" go={back} />
                      </View>
                    ) : library ? (
                      <View style={s.card}>
                        <Field
                          label="Pesquisar nos exercícios baixados"
                          max={120}
                          value={search}
                          change={find}
                        />
                        {found?.map((x) => (
                          <Btn
                            key={x.id}
                            t={x.name + (bans.includes(x.id) ? " · Bloqueado" : "")}
                            go={() =>
                              bans.includes(x.id)
                                ? ask({
                                    message: "Você bloqueou " + x.name + ". Usar mesmo assim?",
                                    go: () => safe(() => append([x])),
                                  })
                                : safe(() => append([x]))
                            }
                          />
                        ))}
                        {found?.length === 0 && (
                          <Text style={s.muted}>Nenhum exercício baixado corresponde à pesquisa.</Text>
                        )}
                        {!cache && (
                          <>
                            <Text style={s.muted}>
                              Nenhum exercício baixado neste aparelho. Conecte-se à internet e prepare os dados uma
                              vez para pesquisar aqui sem conexão.
                            </Text>
                            <Btn
                              t="Preparar para uso offline"
                              off={busy}
                              go={() => void task(async () => setCache(await db.download()))}
                            />
                          </>
                        )}
                        <Btn t="Catálogo completo • online" go={() => pick(true)} />
                        <Btn t="Voltar" go={back} />
                      </View>
                    ) : (
                      <>
                        <View style={s.row}>
                          <Btn
                            t={r.paused ? "Retomar treino" : "Pausar treino"}
                            go={() => safe(() => change(pause(r, now())))}
                          />
                          <Btn
                            t="Revisar e finalizar"
                            go={() => {
                              review(true);
                              top();
                            }}
                          />
                        </View>
                        {r.paused ? (
                          <Text style={s.muted}>
                            Tempo ativo pausado. O descanso tem controle independente.
                          </Text>
                        ) : (
                          <>
                            <Btn t={focused ? "Ver todos os exercícios e opções" : "Modo foco"} go={()=>setFocused(!focused)}/>
                            {!focused && <View style={s.row}>
                              {r.items.map((x, j) => (
                                <Btn
                                  key={x.id}
                                  t={
                                    String(j + 1) +
                                    (x.skipped ? " –" : x.sets.some((a) => a.done) ? " ✓" : "")
                                  }
                                  label={j + 1 + " " + x.name + (x.skipped ? " pulado" : "")}
                                  on={index === j}
                                  go={() => {
                                    setIndex(j);
                                    top();
                                  }}
                                />
                              ))}
                            </View>}
                            {item && (
                              <View style={s.card}>
                                <Text style={s.tag}>
                                  EXERCÍCIO {index + 1} DE {r.items.length} /{" "}
                                  {item.skipped ? "PULADO" : item.replaces ? "SUBSTITUTO" : "ATUAL"}
                                </Text>
                                <Text style={s.title}>{item.name}</Text>
                                <Text style={s.muted}>
                                  {item.mode ?? "Personalizado"} · {item.group}
                                </Text>
                                {!!item.notes && <Text style={s.text}>{item.notes}</Text>}
                                {!!item.instructions && <Text style={s.muted}>{item.instructions}</Text>}
                                {focused && item.targets[item.sets.length] && <Text style={s.text}>Próxima série · {label(item.targets[item.sets.length])}</Text>}
                                {spot &&
                                  (outdated(spot, locals) ? (
                                    <Text style={s.muted}>
                                      A sugestão de carga espera o último treino deste exercício chegar ao servidor.
                                    </Text>
                                  ) : (
                                    suggestion(spot, item, true)
                                  ))}
                                {!focused && item.targets.map((d, j) => (
                                  <Btn
                                    key={j}
                                    t={"Meta " + (j + 1) + " · " + label(d)}
                                    go={() => beginEdit(j, true)}
                                  />
                                ))}
                                {draft && (
                                  <Btn
                                    t="Recuperar edição de série"
                                    on
                                    go={() =>
                                      ask({
                                        message: "Retomar os valores ainda não confirmados?",
                                        go: () => edit(draft),
                                      })
                                    }
                                  />
                                )}
                                {!item.skipped && (
                                  <Btn t="＋ Registrar série" on go={() => beginEdit(item.sets.length)} />
                                )}
                                {item.sets.map((v, j) => (
                                  <View key={v.id} style={{ gap: 6 }}>
                                    <Text style={[s.text, { color: v.done ? c.green : c.text }]}>
                                      {j + 1} · {v.done ? "Concluída" : "Pendente"} · {label(v.data)}
                                    </Text>
                                    <View style={s.row}>
                                      <Btn t="Editar" go={() => beginEdit(j)} />
                                      {v.done ? (
                                        <Btn
                                          t="Desmarcar"
                                          go={() =>
                                            ask({
                                              message: "Desmarcar a série realizada?",
                                              go: () => {
                                                const base = r.rest?.set === v.id ? { ...r, rest: null } : r;
                                                change({
                                                  ...base,
                                                  items: base.items.map((x) =>
                                                    x.id !== item.id
                                                      ? x
                                                      : {
                                                          ...x,
                                                          sets: x.sets.map((y) =>
                                                            y.id === v.id ? { ...y, done: false } : y,
                                                          ),
                                                        },
                                                  ),
                                                });
                                              },
                                            })
                                          }
                                        />
                                      ) : (
                                        <Btn
                                          t="Remover"
                                          danger
                                          go={() =>
                                            ask({
                                              message: "Remover a série pendente?",
                                              go: () =>
                                                update({ sets: item.sets.filter((y) => y.id !== v.id) }),
                                            })
                                          }
                                        />
                                      )}
                                      {!item.skipped && (
                                        <Btn
                                          t="Copiar"
                                          go={() => beginEdit(item.sets.length, false, v.data)}
                                        />
                                      )}
                                    </View>
                                  </View>
                                ))}
                                {!focused && <View style={s.row}>
                                  <Btn t="Último treino" go={past} />
                                  <Btn t="＋ Meta" go={() => beginEdit(item.targets.length, true)} />
                                  {!item.skipped && (
                                    <Btn
                                      t="Substituir"
                                      go={() => {
                                        why("variation");
                                        choices(undefined);
                                        block([]);
                                        top();
                                      }}
                                    />
                                  )}
                                </View>}
                                {history && (
                                  <>
                                    <Text style={s.tag}>HISTÓRICO DO EXERCÍCIO</Text>
                                    {!history.length && (
                                      <Text style={s.muted}>Nenhum dado anterior disponível.</Text>
                                    )}
                                    {history.map((v, j) => (
                                      <Btn
                                        key={j}
                                        t={"Copiar · " + label(v)}
                                        go={() => beginEdit(item.sets.length, false, v)}
                                      />
                                    ))}
                                  </>
                                )}
                                <View style={s.row}>
                                  {!focused && <><Btn
                                    t="↑"
                                    label="Mover para cima"
                                    off={!index}
                                    go={() =>
                                      safe(() => {
                                        change({ ...r, items: move(r.items, index, -1) });
                                        setIndex(index - 1);
                                      })
                                    }
                                  />
                                  <Btn
                                    t="↓"
                                    label="Mover para baixo"
                                    off={index === r.items.length - 1}
                                    go={() =>
                                      safe(() => {
                                        change({ ...r, items: move(r.items, index, 1) });
                                        setIndex(index + 1);
                                      })
                                    }
                                  />
                                  <Btn
                                    t={item.skipped ? "Reincluir" : "Pular"}
                                    off={r.items.some((x) => x.replaces === item.id)}
                                    go={() => safe(() => update({ skipped: !item.skipped }))}
                                  /></>}
                                  <Btn
                                    t="Próximo"
                                    off={index === r.items.length - 1}
                                    go={() => {
                                      setIndex(index + 1);
                                      top();
                                    }}
                                  />
                                </View>
                                {(!focused || item.notes) ? <Field
                                  label="Observações do exercício"
                                  value={item.notes}
                                  change={(notes) => safe(() => update({ notes }))}
                                /> : null}
                              </View>
                            )}
                            <Btn
                              t="＋ Exercícios"
                              on={!item}
                              go={() => {
                                find("");
                                setLibrary(true);
                                top();
                              }}
                            />
                            {(!focused || r.notes) ? <View style={s.card}>
                              <Field
                                label="Observações da sessão"
                                value={r.notes}
                                change={(notes) => safe(() => change({ ...r, notes }))}
                              />
                            </View> : null}
                          </>
                        )}
                        <Btn t="Ajustes de descanso" go={() => settingsOpen(!showSettings)} />
                        {showSettings && (
                          <View style={s.card}>
                            <Btn
                              t={settings.auto ? "Automático ligado" : "Automático desligado"}
                              on={settings.auto}
                              go={() => safe(() => settingsChange({ auto: !settings.auto }))}
                            />
                            <Text style={s.text}>Sem prescrição · {settings.seconds} s</Text>
                            <View style={s.row}>
                              {[-15, 15].map((x) => (
                                <Btn
                                  key={x}
                                  t={x + " s"}
                                  go={() =>
                                    safe(() =>
                                      settingsChange({
                                        seconds: Math.min(3600, Math.max(15, settings.seconds + x)),
                                      }),
                                    )
                                  }
                                />
                              ))}
                            </View>
                            <Btn
                              t={settings.alerts ? "Desligar notificações" : "Ativar notificações"}
                              go={() =>
                                void task(async () => {
                                  if (!settings.alerts && !(await permitAlerts()))
                                    throw Error("Notificação indisponível. O cronômetro continua ativo.");
                                  settingsChange({ alerts: !settings.alerts });
                                })
                              }
                            />
                            <Btn
                              t={settings.sound ? "Som ligado" : "Som desligado"}
                              off={!settings.alerts}
                              on={settings.sound}
                              go={() => safe(() => settingsChange({ sound: !settings.sound }))}
                            />
                          </View>
                        )}
                      </>
                    )}
                  </>
                )}
              </>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
        {picker && (
          <ExerciseCatalog
            token={token}
            blocks={db.blocks}
            onClose={() => pick(false)}
            onAdd={async (_, rows) => append(rows)}
          />
        )}
      </SafeAreaView></SafeAreaProvider>
    </Modal>
  );
}
