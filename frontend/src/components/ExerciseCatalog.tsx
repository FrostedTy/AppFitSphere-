import {SafeAreaProvider,SafeAreaView} from "react-native-safe-area-context";
import { useEffect, useMemo, useState, useRef } from "react";
import {
  ActivityIndicator,
  FlatList,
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
import { colors as C } from "../theme";
import type { TrainingService } from "../services/training";
import {
  archivePrivate,
  loadCatalog,
  loadDetail,
  loadFilters,
  savePrivate,
  setFavorite,
  type Exercise,
} from "../services/catalog";
import {
  applyFavorite,
  createPageLoader,
  draftFor,
  listState,
  queryFor,
  toggle,
  validDraft,
  type Draft,
  type Filters,
} from "../utils/catalog";

type Props = {
  token: string;
  onClose: () => void;
  action?: string;
  onAdd?: (ids: string[], rows: Exercise[]) => Promise<void>;
  // Without it the catalog neither marks nor changes blocked exercises.
  blocks?: TrainingService["blocks"];
};
type Panel = "list" | "filters" | "detail" | "edit";
const labels: Record<string, string> = {
  muscleGroup: "Músculo principal",
  equipment: "Equipamento",
  secondary: "Músculo secundário",
  difficulty: "Dificuldade",
  category: "Categoria",
  movement: "Movimento",
  pattern: "Padrão",
  kind: "Tipo",
  scope: "Origem",
};

function Action({
  text,
  label = text,
  onPress,
  active = false,
  disabled = false,
  primary = false,
  icon = false,
}: {
  icon?: boolean;
  text: string;
  label?: string;
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.action,
        active && s.active,
        primary && s.primary,
        (pressed || disabled) && s.dim,
      ]}
    >
      {icon ? (
        <View style={[s.ban, active && s.banOn]}>
          <View style={[s.slash, active && s.slashOn]} />
        </View>
      ) : (
        <Text style={[s.actionText, active && s.green, primary && s.dark]}>{text}</Text>
      )}
    </Pressable>
  );
}
function Choices({
  title,
  values,
  chosen,
  select,
}: {
  title: string;
  values: string[];
  chosen: string[];
  select: (v: string) => void;
}) {
  return (
    <View style={s.group}>
      <Text style={s.label}>{title}</Text>
      <View style={s.wrap}>
        {values.map((v) => (
          <Action key={v} text={v} active={chosen.includes(v)} onPress={() => select(v)} />
        ))}
      </View>
    </View>
  );
}
export function ExerciseDetails({ item }: { item: Exercise }) {
  const facts = [
    ["Foco principal", item.muscleGroup],
    ["Secundários", item.secondary.join(" · ")],
    ["Equipamento", item.equipment.join(" + ")],
    ["Opcional", item.optionalEquipment.join(" · ")],
    ["Execução", item.instructions],
    ["Dica técnica", item.cue],
    ["Padrão", item.pattern],
    ["Padrão secundário", item.biomechanics?.secondaryPattern],
    [
      "Características",
      [item.kind, item.movement, item.laterality, item.resistance].filter(Boolean).join(" · "),
    ],
    ["Categoria", item.category],
    ["Dificuldade", item.difficulty],
    ["Registro previsto", item.tracking],
    ["Outros nomes", item.aliases.join(" · ")],
    ["Variações do mesmo padrão", item.related?.map((e) => e.name).join(" · ")],
    ["Dados de origem", item.source && item.source.name + " · " + item.source.license],
  ];
  return (
    <>
      <Text style={s.title}>{item.name}</Text>
      {!!item.english && <Text style={s.muted}>{item.english}</Text>}
      <View style={s.placeholder}>
        <Text style={s.muted}>Demonstração visual indisponível</Text>
      </View>
      {facts.map(([key, value]) =>
        value ? (
          <View key={key} style={s.group}>
            <Text style={s.label}>{key}</Text>
            <Text style={s.copy}>{value}</Text>
          </View>
        ) : null,
      )}
      {item.tracking && !item.tracking.includes("repetições") && (
        <Text style={s.muted}>
          O treino atual registra séries por repetições. Esta métrica ainda não está disponível.
        </Text>
      )}
    </>
  );
}

// Remounting on account change also drops selections, drafts and the in-memory page cache.
export function ExerciseCatalog(props: Props) {
  return <Picker key={props.token} {...props} />;
}

function Picker({ token, onAdd, onClose, blocks, action = "Adicionar ao treino" }: Props) {
  const [blocked, setBlocked] = useState<string[]>(() => blocks?.read() ?? []);
  const [pending, setPending] = useState<string[]>();
  useEffect(() => {
    let active = true;
    // Offline the last copy saved on the device stays on screen.
    blocks
      ?.refresh()
      .then(() => {
        if (active) setBlocked(blocks.read());
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [blocks]);
  const [panel, setPanel] = useState<Panel>("list");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>({});
  const [options, setOptions] = useState<Record<string, string[]>>({});
  const [items, setItems] = useState<Exercise[]>([]);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const chosen = useRef(new Map<string, Exercise>());
  const [selected, setSelected] = useState<string[]>([]);
  const [detail, setDetail] = useState<Exercise>();
  const [draft, setDraft] = useState<Draft>(draftFor());
  const [confirm, setConfirm] = useState(false);
  const loader = useMemo(() => createPageLoader((q) => loadCatalog(token, q)), [token]);
  const query = queryFor(search, filters, offset);
  const state = listState(loading, error, items.length);
  const ready = !!options.equipment;
  const list = useRef<FlatList<Exercise>>(null);
  useEffect(() => {
    let active = true;
    if (!ready)
      loadFilters(token)
        .then((data) => {
          if (active) setOptions(data);
        })
        .catch(() => {
          if (active) setError("Não foi possível carregar os filtros.");
        });
    return () => {
      active = false;
    };
  }, [token, ready, refresh]);
  useEffect(() => {
    if (!ready || panel !== "list") return;
    let active = true;
    setLoading(true);
    setError("");
    if (!offset) {
      setItems([]);
      setTotal(0);
      list.current?.scrollToOffset({ offset: 0, animated: false });
    }
    const timer = setTimeout(
      async () => {
        try {
          const page = await loader.read(query);
          if (!active || !page) return;
          setItems((prev) =>
            offset
              ? [...prev, ...page.items.filter((row) => !prev.some((x) => x.id === row.id))]
              : page.items,
          );
          setTotal(page.page.total);
        } catch (e) {
          if (active) setError(e instanceof Error ? e.message : "Erro de rede.");
        } finally {
          if (active) setLoading(false);
        }
      },
      offset ? 0 : 250,
    );
    return () => {
      active = false;
      clearTimeout(timer);
      loader.cancel();
    };
  }, [loader, ready, query, offset, refresh, panel]);
  function reload() {
    loader.invalidate();
    setOffset(0);
    setRefresh((v) => v + 1);
    setError("");
  }
  function back() {
    if (lock.current) return;
    if (pending) {
      setPending(undefined);
      return;
    }
    if (panel === "list") {
      onClose();
      return;
    }
    setPanel(panel === "edit" && detail ? "detail" : "list");
    setConfirm(false);
    setError("");
    setOffset(0);
  }
  function clear() {
    setSearch("");
    setFilters({});
    setOffset(0);
  }
  function filter(k: string, v: string) {
    setFilters((old) => ({ ...old, [k]: old[k] === v ? "" : v }));
    setOffset(0);
  }
  async function perform(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível concluir a operação.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const favorite = (item: Exercise) =>
    perform(async () => {
      const result = await setFavorite(token, item.id, !item.favorite);
      loader.invalidate();
      if (detail?.id === item.id) setDetail({ ...item, ...result });
      if (filters.favorites) reload();
      else setItems((rows) => applyFavorite(rows, item.id, result.favorite));
      setNotice(result.favorite ? "Adicionado aos favoritos" : "Removido dos favoritos");
    });
  const toggleBlock = (item: Exercise) =>
    perform(async () => {
      if (!blocks) return;
      const on = !blocked.includes(item.id);
      await blocks.set(item, on);
      setBlocked(blocks.read());
      setNotice(on ? "Bloqueado: " + item.name : "Desbloqueado: " + item.name);
    });
  function choose(id: string) {
    if (selected.length >= 30 && !selected.includes(id)) {
      setError("Selecione até 30 por vez.");
      return;
    }
    setError("");
    setNotice("");
    const row = detail?.id === id ? detail : items.find((x) => x.id === id);
    if (row) chosen.current.set(id, row);
    setSelected(toggle(selected, id));
  }
  const save = () =>
    perform(async () => {
      const saved = await savePrivate(
        token,
        { ...draft, name: draft.name.trim(), instructions: draft.instructions.trim() },
        detail?.id,
      );
      chosen.current.set(saved.id, saved);
      setDetail(saved);
      setPanel("detail");
      setNotice("Exercício salvo");
      reload();
    });
  const archive = () =>
    perform(async () => {
      if (!detail || detail.official) return;
      await archivePrivate(token, detail.id);
      setSelected((ids) => ids.filter((id) => id !== detail.id));
      setConfirm(false);
      setDetail(undefined);
      setPanel("list");
      reload();
      setNotice("Exercício arquivado");
    });
  const count = Object.values(filters).filter(Boolean).length;
  const titles = {
    list: "Exercícios",
    filters: "Filtrar catálogo",
    detail: "Detalhes",
    edit: detail ? "Editar exercício" : "Novo exercício",
  };
  const rowsOf = (ids: string[]) =>
    ids.map((id) => (detail?.id === id ? detail : chosen.current.get(id)!));
  const add = (ids: string[], sure = false) => {
    if (!onAdd) return;
    if (!sure && ids.some((id) => blocked.includes(id))) {
      setPending(ids);
      return;
    }
    setPending(undefined);
    void perform(() => onAdd(ids, rowsOf(ids)));
  };
  return (
    <Modal visible animationType="slide" onRequestClose={back}>
      <SafeAreaProvider><SafeAreaView style={s.safe}>
        <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <View style={s.shell}>
            <View style={s.header}>
              <View style={s.flex}>
                <Text style={s.kicker}>FIT SPHERE / TREINO</Text>
                <Text accessibilityRole="header" style={s.title}>
                  {titles[panel]}
                </Text>
              </View>
              <Action text={panel === "list" ? "Fechar" : "Voltar"} disabled={busy} onPress={back} />
            </View>
            {busy && <ActivityIndicator color={C.green} />}
            {!!error && (
              <View style={s.row}>
                <Text accessibilityRole="alert" style={[s.flex, s.error]}>
                  {error}
                </Text>
                {panel === "list" && <Action text="Tentar novamente" onPress={reload} />}
              </View>
            )}
            {!!notice && !error && (
              <Text accessibilityLiveRegion="polite" style={s.green}>
                {notice}
              </Text>
            )}
            {pending ? (
              <View style={s.body}>
                <Text accessibilityRole="alert" style={s.name}>
                  Você bloqueou:{" "}
                  {rowsOf(pending.filter((id) => blocked.includes(id)))
                    .map((x) => x.name)
                    .join(", ")}
                  . Usar mesmo assim?
                </Text>
                <Text style={s.muted}>O bloqueio continua valendo para as próximas escolhas.</Text>
                <Action text="Cancelar" onPress={() => setPending(undefined)} />
                <Action primary text="Usar mesmo assim" onPress={() => add(pending, true)} />
              </View>
            ) : panel === "list" ? (
              <>
                <View style={s.row}>
                  <TextInput
                    accessibilityLabel="Pesquisar exercícios"
                    style={[s.input, s.flex]}
                    placeholder="Buscar nome ou sinônimo"
                    placeholderTextColor={C.muted}
                    value={search}
                    maxLength={120}
                    autoCorrect={false}
                    onChangeText={(v) => {
                      setSearch(v);
                      setOffset(0);
                      setNotice("");
                    }}
                  />
                  <Action
                    text={count ? "Filtros · " + count : "Filtros"}
                    active={!!count}
                    disabled={!ready || busy}
                    onPress={() => setPanel("filters")}
                  />
                </View>
                <View style={s.wrap}>
                  <Action
                    text="★ Favoritos"
                    active={!!filters.favorites}
                    onPress={() => filter("favorites", "true")}
                  />
                  <Action
                    text="+ Criar"
                    disabled={!ready || busy}
                    onPress={() => {
                      setDraft(draftFor());
                      setDetail(undefined);
                      setPanel("edit");
                      setNotice("");
                      setError("");
                    }}
                  />
                  {!!(count || search) && <Action text="Limpar" onPress={clear} />}
                </View>
                <View style={s.row}>
                  <Text style={[s.muted, s.flex]}>{loading ? "Buscando…" : total + " resultados"}</Text>
                  {selected.length > 0 && (
                    <Pressable style={s.link} accessibilityRole="button" onPress={() => setSelected([])}>
                      <Text style={s.green}>Limpar seleção</Text>
                    </Pressable>
                  )}
                </View>
                <FlatList
                  ref={list}
                  style={s.flex}
                  data={items}
                  keyboardShouldPersistTaps="handled"
                  initialNumToRender={9}
                  windowSize={7}
                  keyExtractor={(item) => item.id}
                  extraData={[selected, blocked, busy]}
                  ListEmptyComponent={
                    state === "empty" ? (
                      <View style={s.placeholder}>
                        <Text style={s.name}>Nenhum exercício encontrado</Text>
                        <Text style={s.muted}>Tente outro nome ou limpe os filtros.</Text>
                      </View>
                    ) : null
                  }
                  ListFooterComponent={
                    loading && !error ? (
                      <ActivityIndicator color={C.green} />
                    ) : items.length < total && !error ? (
                      <Action text="Carregar mais" onPress={() => setOffset(items.length)} />
                    ) : null
                  }
                  renderItem={({ item }) => {
                    const order = selected.indexOf(item.id),
                      off = blocked.includes(item.id);
                    return (
                      <View style={[s.card, order >= 0 && s.active]}>
                        <Pressable
                          style={s.info}
                          accessibilityRole="button"
                          accessibilityLabel={"Detalhes de " + item.name}
                          disabled={busy}
                          onPress={() =>
                            perform(async () => {
                              setDetail(await loadDetail(token, item.id));
                              setPanel("detail");
                            })
                          }
                        >
                          {!item.official && <Text style={s.kicker}>PERSONALIZADO</Text>}
                          {off && <Text style={s.tag}>BLOQUEADO</Text>}
                          <Text style={[s.name, off && s.dim]}>{item.name}</Text>
                          <Text style={s.muted}>
                            {[item.muscleGroup, ...item.equipment].filter(Boolean).join(" · ") ||
                              "Sem classificação"}
                          </Text>
                        </Pressable>
                        <Action
                          disabled={busy}
                          text={item.favorite ? "★" : "☆"}
                          label={"Favorito: " + item.name}
                          active={item.favorite}
                          onPress={() => favorite(item)}
                        />
                        {blocks && <Action
                          icon
                          disabled={busy}
                          text={off ? "Desbloquear" : "Bloquear"}
                          label={(off ? "Desbloquear " : "Bloquear ") + item.name}
                          onPress={() => toggleBlock(item)}
                          active={off}
                        />}
                        {onAdd && <Action
                          disabled={busy}
                          text={order < 0 ? "+" : String(order + 1)}
                          label={"Selecionar " + item.name}
                          active={order >= 0}
                          onPress={() => choose(item.id)}
                        />}
                      </View>
                    );
                  }}
                />
                {onAdd && <Action
                  primary
                  text={selected.length ? action + " · " + selected.length : "Selecione os exercícios"}
                  disabled={busy || !selected.length}
                  onPress={() => add(selected)}
                />}
              </>
            ) : (
              <>
                <ScrollView
                  key={panel}
                  style={s.flex}
                  contentContainerStyle={s.body}
                  keyboardShouldPersistTaps="handled"
                >
                  {panel === "filters" &&
                    Object.entries(labels).map(([k, title]) => (
                      <Choices
                        key={k}
                        title={title}
                        values={options[k]}
                        chosen={[filters[k]]}
                        select={(v) => filter(k, v)}
                      />
                    ))}
                  {panel === "detail" && detail && (
                    <>
                      <ExerciseDetails item={detail} />
                      <Action
                        text={detail.favorite ? "★ Remover dos favoritos" : "☆ Favoritar"}
                        active={detail.favorite}
                        disabled={busy}
                        onPress={() => favorite(detail)}
                      />
                      {blocks && (
                        <>
                          <Action
                            text={blocked.includes(detail.id) ? "Desbloquear exercício" : "Bloquear exercício"}
                            disabled={busy}
                            onPress={() => toggleBlock(detail)}
                          />
                          <Text style={s.muted}>
                            Exercício bloqueado sai das sugestões e pede confirmação antes de entrar no treino.
                          </Text>
                        </>
                      )}
                      {onAdd && <Action
                        text={selected.includes(detail.id) ? "Retirar da seleção" : "Selecionar e continuar"}
                        disabled={busy}
                        onPress={() => {
                          choose(detail.id);
                          setOffset(0);
                          setPanel("list");
                        }}
                      />}
                      {!detail.official && (
                        <>
                          <Action
                            text="Editar"
                            disabled={busy}
                            onPress={() => {
                              setDraft(draftFor(detail));
                              setPanel("edit");
                              setConfirm(false);
                            }}
                          />
                          <Action
                            text={confirm ? "Confirmar arquivamento" : "Arquivar"}
                            disabled={busy}
                            onPress={() => (confirm ? archive() : setConfirm(true))}
                          />
                          {confirm && (
                            <Text style={s.error}>
                              Fichas que usam este exercício exigirão substituição. O histórico será mantido.
                            </Text>
                          )}
                        </>
                      )}
                    </>
                  )}
                  {panel === "edit" && (
                    <>
                      <Text style={s.label}>Nome</Text>
                      <TextInput
                        style={s.input}
                        accessibilityLabel="Nome do exercício"
                        value={draft.name}
                        maxLength={120}
                        placeholderTextColor={C.muted}
                        placeholder="Nome do exercício"
                        onChangeText={(name) => setDraft({ ...draft, name })}
                      />
                      <Text style={s.label}>Instruções opcionais</Text>
                      <TextInput
                        style={s.input}
                        accessibilityLabel="Instruções"
                        multiline
                        value={draft.instructions}
                        maxLength={5000}
                        onChangeText={(instructions) => setDraft({ ...draft, instructions })}
                      />
                      <Choices
                        title="Grupo principal"
                        values={options.muscleGroup}
                        chosen={[draft.muscleGroup]}
                        select={(muscleGroup) => setDraft({ ...draft, muscleGroup })}
                      />
                      <Choices
                        title="Equipamentos necessários · até 12"
                        values={options.equipment}
                        chosen={draft.equipment}
                        select={(v) => setDraft({ ...draft, equipment: toggle(draft.equipment, v) })}
                      />
                    </>
                  )}
                </ScrollView>
                {panel === "filters" && (
                  <View style={s.row}>
                    <Action text="Limpar" onPress={clear} />
                    <View style={s.flex}>
                      <Action primary text="Ver resultados" onPress={back} />
                    </View>
                  </View>
                )}
                {panel === "edit" && (
                  <Action
                    primary
                    text="Salvar exercício"
                    disabled={busy || !validDraft(draft)}
                    onPress={save}
                  />
                )}
                {onAdd && panel === "detail" && detail && (
                  <Action
                    primary
                    text={
                      selected.some((id) => id !== detail.id)
                        ? "Adicionar com a seleção · " + new Set([...selected, detail.id]).size
                        : action
                    }
                    disabled={busy || (selected.length >= 30 && !selected.includes(detail.id))}
                    onPress={() => add([...new Set([...selected, detail.id])])}
                  />
                )}
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView></SafeAreaProvider>
    </Modal>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.background },
  shell: {
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 14,
    gap: 10,
  },
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 18, paddingBottom: 6 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  group: { gap: 8, marginBottom: 12 },
  body: { gap: 12, paddingBottom: 24 },
  kicker: { fontSize: 11, color: C.green, letterSpacing: 1.5, fontWeight: "800" },
  title: { fontSize: 25, fontWeight: "800", color: C.text, marginTop: 4 },
  name: { fontSize: 16, color: C.text, fontWeight: "700" },
  muted: { fontSize: 13, color: C.muted, lineHeight: 19 },
  label: { color: C.green, fontWeight: "700", fontSize: 14 },
  copy: { color: C.text, fontSize: 16, lineHeight: 23 },
  green: { color: C.green },
  dark: { color: C.background },
  error: { color: C.red },
  placeholder: {
    backgroundColor: C.surface,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 16,
    minHeight: 96,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    padding: 16,
  },
  input: {
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 12,
    color: C.text,
    fontSize: 16,
    padding: 12,
    minHeight: 50,
  },
  card: {
    backgroundColor: C.surface,
    borderColor: C.border,
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 10,
    marginBottom: 9,
  },
  info: { flex: 1, gap: 4, minHeight: 48, justifyContent: "center" },
  link: { minHeight: 48, justifyContent: "center" },
  action: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.raised,
    minHeight: 48,
    minWidth: 48,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  actionText: { fontSize: 15, fontWeight: "700", color: C.text, textAlign: "center" },
  primary: { backgroundColor: C.green, borderColor: C.green, minHeight: 54 },
  active: { borderColor: C.green, backgroundColor: "#21301B" },
  dim: { opacity: 0.55 },
  tag: { fontSize: 11, color: C.red, letterSpacing: 1.5, fontWeight: "800" },
  ban: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: C.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  banOn: { borderColor: C.red },
  slash: { width: 17, height: 2, backgroundColor: C.muted, transform: [{ rotate: "45deg" }] },
  slashOn: { backgroundColor: C.red },
});
