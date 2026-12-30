import React, { useEffect, useRef, useState } from "react";
import {
  AppState,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { randomUUID } from "expo-crypto";
import { s, Btn, Field } from "./PlanEditor";
import { fmt } from "./ProgressChart";
import { colors as c } from "../theme";
import type { Photo, vault } from "../utils/vault";
import { instant, localTime, type BodyRow } from "../utils/body";
import { angles, dayWeight, gap, newest, showDate, showTime, type Shot } from "../utils/photos";
import type { TrainingService } from "../services/training";

type Draft = Pick<Photo, "date" | "position" | "note">;
type Picture = Pick<Photo, "image" | "thumb">;
type View_ =
  | { kind: "form"; picture: Picture; start: Draft; photo?: Photo }
  | { kind: "photo"; photo: Photo; broken?: boolean }
  | { kind: "pair"; pair: [Photo, Photo] };
const uri = (image: string) => ({ uri: "data:image/jpeg;base64," + image });
const titles = { form: "Nova foto", photo: "Foto", pair: "Antes e depois" };
const page = 12;
// The picker answers while the app is still returning to the foreground.
const foreground = () =>
  new Promise<void>((done) => {
    if (AppState.currentState === "active") return done();
    const sub = AppState.addEventListener("change", (v) => {
      if (v !== "active") return;
      sub.remove();
      done();
    });
  });

export function PhotoGallery({
  db,
  rows,
  store,
  pick,
  shrink,
}: {
  db: TrainingService;
  rows: BodyRow[];
  store: ReturnType<typeof vault>;
  pick: (camera: boolean) => Promise<Picture | undefined>;
  shrink: (image: string) => Promise<string | undefined>;
}) {
  // Kept with the photos, only on this device. Opening them still takes a tap each time.
  const [accepted, accept] = useState(() => db.read<{ version: number; at: string }>("photos-consent"));
  const [allowed, allow] = useState(false),
    [leaving, leave] = useState(false),
    [shots, set] = useState<Shot[]>([]),
    [filter, only] = useState<string>(),
    [limit, more] = useState(page),
    [picks, choose] = useState<string[]>(),
    [error, fail] = useState(""),
    [notice, tell] = useState(""),
    [busy, lock] = useState(false);
  const [view, setView] = useState<View_>(),
    [draft, write] = useState<Draft>({ date: "", position: angles[0], note: "" }),
    [asking, ask] = useState<"discard" | "delete">(),
    [full, zoom] = useState<string>();
  const active = useRef(true),
    guard = useRef(false),
    opened = useRef(false);
  opened.current = !!view;
  useEffect(() => {
    active.current = true;
    const sub = AppState.addEventListener("change", (v) => {
      active.current = v === "active";
      if (active.current || !opened.current) return;
      show(undefined);
      choose(undefined);
      tell("A foto aberta foi fechada quando você saiu do app. O que não estava salvo foi descartado.");
    });
    return () => {
      active.current = false;
      sub.remove();
    };
  }, []);
  function show(next?: View_) {
    setView(next);
    ask(undefined);
    zoom(undefined);
    fail("");
    tell("");
  }
  async function task(fn: () => Promise<void>, message: string) {
    if (guard.current) return;
    guard.current = true;
    lock(true);
    fail("");
    tell("");
    try {
      await fn();
    } catch {
      fail(message);
    } finally {
      guard.current = false;
      lock(false);
    }
  }
  async function list() {
    await store.recover();
    const all: Shot[] = [];
    for (const id of store.ids()) {
      try {
        const { image, ...p } = await store.read(id);
        all.push({ ...p, thumb: p.thumb ?? (await shrink(image).catch(() => undefined)) });
      } catch {
        all.push({ id, date: "", position: "Arquivo indisponível", note: "", broken: true });
      }
    }
    set(newest(all));
  }
  const enter = () =>
    void task(async () => {
      if (!accepted) {
        const value = { version: 1, at: new Date().toISOString() };
        db.write("photos-consent", value);
        accept(value);
      }
      allow(true);
      await list();
    }, "Não foi possível abrir as fotos deste aparelho. Tente de novo.");
  const add = (camera: boolean) =>
    void task(
      async () => {
        const picture = await pick(camera);
        if (!picture) return;
        await foreground();
        const start = { date: localTime(), position: filter ?? angles[0], note: "" };
        write(start);
        show({ kind: "form", picture, start });
      },
      camera
        ? "Não foi possível usar a câmera. Confira a permissão e o espaço do aparelho."
        : "Não foi possível abrir esta foto. Confira o espaço do aparelho ou escolha outra.",
    );
  const open = (x: Shot) =>
    void task(async () => {
      if (x.broken) return show({ kind: "photo", photo: { ...x, image: "" }, broken: true });
      const photo = await store.read(x.id);
      if (active.current) show({ kind: "photo", photo });
    }, "Não foi possível abrir a foto.");
  const compare = (ids: string[]) =>
    void task(async () => {
      const [a, b] = await Promise.all(ids.map(store.read));
      if (!active.current) return;
      choose(undefined);
      show({ kind: "pair", pair: a.date <= b.date ? [a, b] : [b, a] });
    }, "Não foi possível comparar estas fotos.");
  function tap(x: Shot) {
    if (!picks) return open(x);
    if (picks.includes(x.id)) return choose(picks.filter((id) => id !== x.id));
    if (picks.length) compare([picks[0], x.id]);
    else choose([x.id]);
  }
  function edit(photo: Photo) {
    const start = { date: localTime(new Date(photo.date)), position: photo.position, note: photo.note };
    write(start);
    show({ kind: "form", picture: photo, start, photo });
  }
  function save() {
    if (view?.kind !== "form") return;
    const { photo, picture } = view;
    let next: Draft;
    try {
      next = { ...draft, position: draft.position.trim(), date: moment(draft, view) };
    } catch (e) {
      return fail((e as Error).message);
    }
    void task(async () => {
      let saved: Photo;
      if (photo) saved = await store.edit(photo.id, randomUUID(), next);
      else await store.save((saved = { ...next, id: randomUUID(), ...picture }));
      const { image, ...shot } = saved;
      const thumb = shot.thumb ?? shots.find((x) => x.id === photo?.id)?.thumb;
      set(newest([...shots.filter((x) => x.id !== photo?.id), { ...shot, thumb }]));
      if (filter && filter !== next.position) only(undefined);
      show(photo && active.current ? { kind: "photo", photo: saved } : undefined);
      tell(photo ? "Alterações salvas neste aparelho." : "Foto guardada neste aparelho.");
    }, "Não foi possível salvar. Confira o espaço do aparelho e tente de novo.");
  }
  const remove = (id: string) =>
    void task(async () => {
      await store.remove(id);
      const left = shots.filter((x) => x.id !== id);
      set(left);
      if (!left.some((x) => x.position === filter)) only(undefined);
      show(undefined);
      tell("Foto excluída do app. A original da galeria não foi alterada.");
    }, "Não foi possível excluir a foto. Tente de novo.");
  const dirty =
    view?.kind === "form" &&
    (!view.photo || (["date", "position", "note"] as const).some((k) => draft[k] !== view.start[k]));
  function back() {
    if (busy) return;
    if (full) return zoom(undefined);
    if (asking) return ask(undefined);
    if (dirty) return ask("discard");
    leaveForm();
  }
  const leaveForm = () =>
    show(view?.kind === "form" && view.photo ? { kind: "photo", photo: view.photo } : undefined);
  const weight = (iso: string) => {
    const kg = dayWeight(rows, iso);
    return kg == null ? "Sem peso registrado neste dia" : "Peso do dia: " + fmt(kg) + " kg";
  };
  let typed = "";
  if (view?.kind === "form")
    try {
      typed = weight(moment(draft, view));
    } catch {}
  const good = shots.filter((x) => !x.broken),
    positions = [...new Set(good.map((x) => x.position))],
    visible = filter ? shots.filter((x) => x.position === filter) : shots,
    usable = visible.filter((x) => !x.broken);
  const messages = (
    <>
      {busy && <Text style={s.muted}>Processando no aparelho…</Text>}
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
    </>
  );
  const picture = (image: string, label: string, height: number) => (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={label + ". Ampliar"}
      onPress={() => zoom(image)}
      style={g.frame}
    >
      <Image source={uri(image)} resizeMode="contain" style={{ width: "100%", height }} />
    </Pressable>
  );
  if (!allowed)
    return (
      <View style={s.card}>
        <Text style={s.tag}>FOTOS PRIVADAS</Text>
        <Text style={s.muted}>
          Acompanhe sua evolução com fotos guardadas só neste aparelho, sem envio nem cópia na nuvem. Se você
          desinstalar o app, elas se perdem. As fotos da sua galeria não são alteradas.
        </Text>
        {messages}
        <Btn t={accepted ? "Abrir minhas fotos" : "Concordo e quero abrir minhas fotos"} on off={busy} go={enter} />
      </View>
    );
  return (
    <>
      <View style={s.card} pointerEvents={busy ? "none" : "auto"}>
        <Text style={s.tag}>FOTOS PRIVADAS · SÓ NESTE APARELHO</Text>
        {!view && messages}
        {picks ? (
          <>
            <Text style={s.h}>{picks.length ? "Agora toque na segunda foto" : "Toque em duas fotos"}</Text>
            <View style={s.row}>
              {!picks.length && usable.length > 2 && (
                <Btn t="Primeira e última" go={() => compare([usable[0].id, usable[usable.length - 1].id])} />
              )}
              <Btn t="Cancelar" go={() => choose(undefined)} />
            </View>
          </>
        ) : (
          <View style={s.row}>
            <Btn t="Tirar foto" label="Tirar foto com a câmera" on go={() => add(true)} />
            <Btn t="Da galeria" label="Escolher foto da galeria" go={() => add(false)} />
            {good.length > 1 && <Btn t="Comparar" go={() => choose([])} />}
          </View>
        )}
        {positions.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {[undefined, ...positions].map((x) => (
              <Btn
                key={x ?? "all"}
                t={x ?? "Todas"}
                on={filter === x}
                go={() => {
                  only(x);
                  more(page);
                }}
              />
            ))}
          </ScrollView>
        )}
        {!shots.length && !busy && (
          <Text style={s.muted}>
            Nenhuma foto nesta conta. Para comparar bem, use sempre a mesma posição, distância e luz.
          </Text>
        )}
        <View style={g.grid}>
          {visible.slice(0, limit).map((x) => {
            const chosen = !!picks?.includes(x.id),
              kg = x.broken ? null : dayWeight(rows, x.date);
            return (
              <Pressable
                key={x.id}
                accessibilityRole="button"
                accessibilityLabel={
                  x.broken
                    ? x.position
                    : `Foto ${x.position}, ${showDate(x.date)}` + (kg == null ? "" : `, ${fmt(kg)} kg`)
                }
                accessibilityState={{ selected: chosen, disabled: !!picks && !!x.broken }}
                disabled={!!picks && !!x.broken}
                onPress={() => tap(x)}
                style={({ pressed }) => [g.tile, { opacity: pressed ? 0.72 : 1 }]}
              >
                <View style={[g.thumb, chosen && { borderColor: c.green }]}>
                  {x.thumb ? (
                    <Image source={uri(x.thumb)} resizeMode="cover" style={g.fill} />
                  ) : (
                    <Text style={[s.muted, { textAlign: "center" }]}>{x.broken ? "Indisponível" : "Abrir"}</Text>
                  )}
                </View>
                {!x.broken && (
                  <>
                    <Text style={g.date}>{showDate(x.date)}</Text>
                    <Text numberOfLines={1} style={g.small}>
                      {x.position}
                    </Text>
                    {kg != null && <Text style={g.small}>{fmt(kg)} kg</Text>}
                  </>
                )}
              </Pressable>
            );
          })}
        </View>
        {visible.length > limit && <Btn t="Ver mais fotos" go={() => more(limit + page)} />}
        {!picks &&
          (leaving ? (
            <>
              <Text style={s.text}>Retirar a autorização apaga todas as fotos guardadas aqui.</Text>
              <Btn
                t="Retirar e apagar fotos"
                danger
                go={() =>
                  void task(async () => {
                    await store.destroy();
                    db.write("photos-consent", null);
                    set([]);
                    only(undefined);
                    leave(false);
                    accept(null);
                    allow(false);
                  }, "Não foi possível apagar todas as fotos. Tente de novo.")
                }
              />
              <Btn t="Cancelar" go={() => leave(false)} />
            </>
          ) : (
            <Btn t="Retirar autorização" go={() => leave(true)} />
          ))}
      </View>
      {view && (
        <Modal visible onRequestClose={back} animationType="slide">
          <SafeAreaProvider>
            <SafeAreaView style={s.root}>
              <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
                <View style={s.bar}>
                  <View style={s.row}>
                    <Btn t="‹" label="Voltar" go={back} />
                    <View style={s.grow}>
                      <Text style={s.tag}>FOTOS PRIVADAS</Text>
                      <Text accessibilityRole="header" style={s.h}>
                        {view.kind === "form" && view.photo ? "Editar foto" : titles[view.kind]}
                      </Text>
                    </View>
                    {view.kind === "form" && (
                      <Btn
                        t="Salvar"
                        on
                        off={busy || !!asking || !dirty || !draft.position.trim()}
                        go={save}
                      />
                    )}
                  </View>
                  {messages}
                  {asking && (
                    <View style={s.card}>
                      <Text style={s.text}>
                        {asking === "delete"
                          ? "Excluir esta foto do app? Não dá para desfazer. A original da galeria continua lá."
                          : view.kind === "form" && view.photo
                            ? "Descartar as alterações?"
                            : "Descartar esta foto sem guardar?"}
                      </Text>
                      <View style={s.row}>
                        <Btn t="Cancelar" go={() => ask(undefined)} />
                        {asking === "delete" && view.kind === "photo" ? (
                          <Btn t="Excluir foto" label="Confirmar exclusão" danger go={() => remove(view.photo.id)} />
                        ) : (
                          <Btn t="Descartar" danger go={leaveForm} />
                        )}
                      </View>
                    </View>
                  )}
                </View>
                <ScrollView
                  key={view.kind}
                  pointerEvents={busy || asking ? "none" : "auto"}
                  contentContainerStyle={s.body}
                  keyboardShouldPersistTaps="handled"
                >
                  {view.kind === "form" && (
                    <>
                      {picture(view.picture.image, "Prévia da foto", 260)}
                      <Text style={s.tag}>POSIÇÃO</Text>
                      <View style={s.row}>
                        {angles.map((x) => (
                          <Btn
                            key={x}
                            t={x}
                            on={draft.position === x}
                            go={() => write({ ...draft, position: x })}
                          />
                        ))}
                      </View>
                      <Field
                        label="Ou escreva outra posição"
                        max={40}
                        value={angles.includes(draft.position) ? "" : draft.position}
                        change={(position) => write({ ...draft, position })}
                      />
                      <Field
                        label="Data e hora da foto · AAAA-MM-DD HH:MM"
                        max={16}
                        value={draft.date}
                        change={(date) => write({ ...draft, date })}
                      />
                      {!!typed && <Text style={s.muted}>{typed}</Text>}
                      <Field
                        label="Nota (opcional)"
                        max={250}
                        value={draft.note}
                        change={(note) => write({ ...draft, note })}
                      />
                    </>
                  )}
                  {view.kind === "photo" && view.broken && (
                    <Text style={s.text}>
                      Este arquivo não pode mais ser aberto neste aparelho. Você pode excluir o registro.
                    </Text>
                  )}
                  {view.kind === "photo" && !view.broken && (
                    <>
                      {picture(view.photo.image, "Foto " + view.photo.position, 420)}
                      <View style={s.card}>
                        <Text style={s.h}>{view.photo.position}</Text>
                        <Text style={s.text}>{showTime(view.photo.date)}</Text>
                        <Text style={s.text}>{weight(view.photo.date)}</Text>
                        {!!view.photo.note && <Text style={s.muted}>{view.photo.note}</Text>}
                      </View>
                      <View style={s.row}>
                        <Btn t="Editar" on go={() => edit(view.photo)} />
                        {good.length > 1 && (
                          <Btn
                            t="Comparar com outra"
                            go={() => {
                              choose([view.photo.id]);
                              show(undefined);
                            }}
                          />
                        )}
                      </View>
                    </>
                  )}
                  {view.kind === "photo" && <Btn t="Excluir foto" danger go={() => ask("delete")} />}
                  {view.kind === "pair" && (
                    <>
                      <Text style={s.title}>{gap(view.pair[0].date, view.pair[1].date)}</Text>
                      <View style={g.pair}>
                        {view.pair.map((x, i) => (
                          <View key={x.id} style={g.half}>
                            <Text style={s.tag}>{i ? "DEPOIS" : "ANTES"}</Text>
                            {picture(x.image, (i ? "Depois, " : "Antes, ") + showDate(x.date), 300)}
                            <Text style={s.text}>{showDate(x.date)}</Text>
                            <Text style={s.muted}>{x.position}</Text>
                            <Text style={s.muted}>{weight(x.date)}</Text>
                          </View>
                        ))}
                      </View>
                      {view.pair[0].position !== view.pair[1].position && (
                        <Text style={{ color: c.orange }}>
                          As posições são diferentes. Fotos na mesma posição são mais fáceis de comparar.
                        </Text>
                      )}
                      <Btn
                        t="Escolher outras fotos"
                        go={() => {
                          show(undefined);
                          choose([]);
                        }}
                      />
                    </>
                  )}
                </ScrollView>
              </KeyboardAvoidingView>
              {full && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Fechar foto ampliada"
                  onPress={() => zoom(undefined)}
                  style={g.full}
                >
                  <Image source={uri(full)} resizeMode="contain" style={g.fill} />
                  <Text style={g.hint}>Toque para fechar</Text>
                </Pressable>
              )}
            </SafeAreaView>
          </SafeAreaProvider>
        </Modal>
      )}
    </>
  );
}
// The field shows minutes. Keep the original instant when the person did not touch it.
function moment(draft: Draft, view: Extract<View_, { kind: "form" }>) {
  return view.photo && draft.date === view.start.date ? view.photo.date : instant(draft.date);
}
const g = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: { width: "31%", gap: 2 },
  thumb: {
    aspectRatio: 3 / 4,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: c.border,
    backgroundColor: c.background,
    overflow: "hidden",
    justifyContent: "center",
  },
  fill: { width: "100%", height: "100%" },
  frame: { backgroundColor: c.surface, borderRadius: 14, overflow: "hidden" },
  date: { color: c.text, fontSize: 13, fontWeight: "700" },
  small: { color: c.muted, fontSize: 13 },
  pair: { flexDirection: "row", gap: 10 },
  half: { flex: 1, gap: 6 },
  full: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "#000",
  },
  hint: { position: "absolute", bottom: 32, alignSelf: "center", color: c.text, fontSize: 14 },
});
