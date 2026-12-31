import { countLabel } from "../utils/launch";
import React, { useState, useMemo, useEffect, useRef } from "react";
import { ScrollView, View, Text, Pressable, BackHandler } from "react-native";
import { s, Btn, Field } from "../components/PlanEditor";
import { Chart, fmt } from "../components/ProgressChart";
import { colors as c } from "../theme";
import { apiRequest } from "../services/api";
import { pages } from "../services/history";
import type { TrainingService } from "../services/training";
import { fields, kinds, type Metric, type Plan } from "../utils/plans";
import { formatTime, type Data, type Cache } from "../utils/execution";
import {
  day,
  month,
  shift,
  combine,
  filter,
  analyze,
  calendar,
  validDay,
  period,
  previous,
  stamp,
  missing,
  duration,
  delta,
  normalize,
  type Session,
  type Filter,
} from "../utils/analysis";

const short = (x: string) => x.split("-").reverse().join("/");
const when = (x: Session) => new Date(stamp(x)).toLocaleString("pt-BR");
const sync = (x: Session) => (x.conflict ? "Conflito" : x.pending ? "Envio pendente" : "Sincronizado");
const detail = (d: Data) =>
  [
    kinds[d.kind] || "Tipo desconhecido",
    d.bodyweight ? "Peso corporal" : "",
    ...(Object.keys(fields) as Metric[])
      .filter((k) => d[k] != null)
      .map((k) => fields[k][0] + " " + fmt(d[k]!)),
    d.notes,
  ]
    .filter(Boolean)
    .join(" · ");
const tabs = ["Painel", "Histórico", "Calendário", "Exercício", "Recordes", "Músculos"] as const;
type Tab = (typeof tabs)[number];
const ranges = [7, 30, 90, -6, -12, 0] as const;
export function Details({ x }: { x: Session }) {
  const r = x.run,
    ms = duration(x);
  return (
    <>
      <View style={s.card}>
        <Text style={s.tag}>
          {sync(x)} · {r.ended ? "Encerrado" : "Em andamento"}
        </Text>
        <Text style={s.title}>{r.name}</Text>
        <Text style={s.text}>{when(x)}</Text>
        <Text style={s.muted}>
          {r.source ? "Ficha " + r.source.name + " · v" + r.source.version : "Sem ficha identificada"} ·{" "}
          {ms == null ? "Duração indisponível" : (x.legacy ? "Total " : "Ativo ") + formatTime(ms)}
        </Text>
        {!!r.notes && <Text style={s.text}>{r.notes}</Text>}
        {x.legacy && (
          <Text style={s.muted}>Legado · modalidade, pausas ou músculos secundários podem faltar.</Text>
        )}
      </View>
      {r.items.map((i) => (
        <View style={s.card} key={i.id}>
          <Text style={s.h}>{i.name}</Text>
          <Text style={s.muted}>
            {[i.mode, i.group, i.notes].filter(Boolean).join(" · ") || "Sem classificação"}
          </Text>
          {i.skipped && <Text style={s.tag}>Pulado ou substituído</Text>}
          {i.replaces && (
            <Text style={s.tag}>Substituiu {r.items.find((t) => t.id === i.replaces)?.name}</Text>
          )}
          {i.sets.map((v, n) => (
            <Text style={v.done ? s.text : s.muted} key={v.id}>
              {n + 1} · {v.done ? "Concluída" : "Pendente"} · {detail(v.data)}
            </Text>
          ))}
          {!i.sets.length && <Text style={s.muted}>Sem séries registradas.</Text>}
        </View>
      ))}
    </>
  );
}
function Tile({ title, value }: { title: string; value: string | number }) {
  return (
    <View style={[s.card, s.grow]}>
      <Text style={s.muted}>{title}</Text>
      <Text style={s.h}>{value}</Text>
    </View>
  );
}
function SessionCard({ x, open }: { x: Session; open: () => void }) {
  return (
    <Pressable accessibilityRole="button" style={s.card} onPress={open}>
      <Text style={s.tag}>
        {when(x)} · {sync(x)}
      </Text>
      <Text style={s.h}>{x.run.name} ›</Text>
      <Text style={s.muted}>
        {x.run.source?.name ?? "Sem ficha identificada"} ·{" "}
        {!x.run.ended ? "Em andamento" : missing(x) ? missing(x) + " séries não realizadas" : "Encerrado"} ·{" "}
        {x.run.items.map((i) => i.name).join(" · ") || "Sem exercícios"}
      </Text>
    </Pressable>
  );
}
function Agenda({ rows, plan, open }: { rows: Session[]; plan?: Plan; open: (s: Session) => void }) {
  const [anchor, set] = useState(day(new Date())),
    [weekly, toggle] = useState(false);
  const grid = calendar(anchor, weekly, rows, plan),
    selected = grid.find((x) => x.key === anchor)!;
  const due = grid.filter((x) => x.due && (weekly || x.key.slice(0, 7) === anchor.slice(0, 7)));
  const nav = (n: number) => set(weekly ? shift(anchor, n * 7) : month(anchor, n));
  return (
    <>
      <View style={s.card}>
        <View style={s.row}>
          <Btn t="Mês" on={!weekly} go={() => toggle(false)} />
          <Btn t="Semana" on={weekly} go={() => toggle(true)} />
          <Btn t="Hoje" go={() => set(day(new Date()))} />
        </View>
        <View style={[s.row, { justifyContent: "space-between" }]}>
          <Btn t="‹" label="Período anterior" go={() => nav(-1)} />
          <Text style={s.h}>{short(anchor)}</Text>
          <Btn t="›" label="Próximo período" go={() => nav(1)} />
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {["S", "T", "Q", "Q", "S", "S", "D"].map((v, i) => (
            <Text key={i} style={[s.muted, { width: "14.28%", textAlign: "center" }]}>
              {v}
            </Text>
          ))}
          {grid.map((x) => {
            const mark = [
              x.done ? "✓" : "",
              x.target ? "P" : x.rest ? "–" : "",
              x.partial ? "!" : "",
              x.pending ? "↑" : "",
            ].join("");
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: x.key === anchor }}
                accessibilityLabel={[
                  short(x.key),
                  x.done + " realizados",
                  x.target?.name,
                  x.rest ? "descanso" : "",
                  x.partial ? "parcial" : "",
                  x.pending ? "envio pendente" : "",
                ].join(" ")}
                key={x.key}
                onPress={() => set(x.key)}
                style={{
                  width: "14.28%",
                  minHeight: 50,
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: x.key === anchor ? c.raised : undefined,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: x.key === anchor ? c.green : "transparent",
                }}
              >
                <Text style={x.done ? s.tag : s.text}>{Number(x.key.slice(-2))}</Text>
                <Text style={{ fontSize: 11, color: c.green }}>{mark}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={s.muted}>
          ✓ Realizado · P Planejado · – Descanso · ! Parcial ou aberto · ↑ Envio pendente
        </Text>
        <Text style={s.text}>
          {selected.target?.name ?? (selected.rest ? "Descanso" : "Sem programação conhecida")}
        </Text>
        <Text style={s.muted}>
          {plan
            ? "Referência • " +
              plan.name +
              " hoje. Coincidências até hoje na grade exibida " +
              due.filter((x) => x.matched).length +
              "/" +
              due.length +
              ". A agenda pode ter mudado."
            : "Ative uma ficha e atualize para ver a programação."}
        </Text>
      </View>
      {selected.sessions.map((x) => (
        <SessionCard key={x.run.id} x={x} open={() => open(x)} />
      ))}
      {!selected.sessions.length && <Text style={s.muted}>Sem registros neste dia.</Text>}
    </>
  );
}
const compare = (a: number, b: number) => {
  const d = delta(a, b);
  return fmt(a) + " vs. " + fmt(b) + (d == null ? "" : " · " + (d > 0 ? "+" : "") + fmt(d) + "%");
};
export function ProgressScreen({
  token,
  db,
  back,
  body,
  sleep,
}: {
  token: string;
  db: TrainingService;
  back: () => void;
  body: () => void;
  sleep: () => void;
}) {
  const [tab, tabTo] = useState<Tab>("Painel"),
    [chosen, choose] = useState<Session>(),
    [rev, bump] = useState(0);
  const [remote, save] = useState(() => {
    const header = db.read<{ at: number; ids: string[]; plan?: Plan | null }>("history6");
    return header
      ? {
          ...header,
          items: header.ids.map((id) => db.read<Session>("closed:" + id)).filter((x): x is Session => !!x),
        }
      : null;
  });
  const [status, message] = useState(""),
    [loading, load] = useState(false);
  const [range, setRange] = useState(period(day(new Date()), 30)),
    [custom, setCustom] = useState(false),
    [f, set] = useState<Filter>({}),
    [filters, toggle] = useState(false);
  const [search, find] = useState(""),
    [page, turn] = useState(0),
    [axis, plot] = useState(""),
    [older, order] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const top = () => scroll.current?.scrollTo({ y: 0, animated: false });
  const go = (t: Tab) => {
    tabTo(t);
    turn(0);
    toggle(false);
    top();
  };
  const open = (s: Session) => {
    choose(s);
    top();
  };
  const refresh = async () => {
    load(true);
    message("");
    try {
      const items = await pages<Session>("history", token);
      const { plan } = await apiRequest<{ plan: Plan | null }>("/api/v1/progress/schedule", { token });
      const known = new Set(remote?.ids);
      for (const item of items) if (!known.has(item.run.id)) db.write("closed:" + item.run.id, item);
      const header = { at: Date.now(), ids: items.map((x) => x.run.id), plan };
      db.write("history6", header);
      save({ ...header, items });
    } catch {
      message("Atualização indisponível. Confira conexão e armazenamento. Somente dados salvos.");
    } finally {
      load(false);
    }
  };
  useEffect(() => {
    void refresh();
    return db.listen(() => bump((n) => n + 1));
  }, [db]);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (chosen) choose(undefined);
      else back();
      return true;
    });
    return () => sub.remove();
  }, [chosen, back]);
  const rows = useMemo(() => combine(remote?.items ?? [], db.list()), [remote, rev, db]);
  const plan = useMemo(
    () => (remote ? (remote.plan ?? undefined) : db.read<Cache>("cache")?.plans.find((p) => p.active)),
    [db, remote],
  );
  const available = useMemo(() => {
    const moves = new Map<string, string>(),
      groups = new Set<string>(),
      plans = new Map<string, string>();
    for (const { run: r } of rows) {
      if (r.source) plans.set(r.source.planId, r.source.name);
      for (const i of r.items) {
        moves.set(i.exerciseId, i.name);
        if (i.group) groups.add(i.group);
      }
    }
    return { moves, groups, plans };
  }, [rows]);
  const valid = (!range.from || validDay(range.from)) && validDay(range.to) && range.from <= range.to;
  const selected = useMemo(() => (valid ? filter(rows, range, f) : []), [rows, range, f, valid]);
  const stats = useMemo(() => analyze(selected, f), [selected, f]);
  const records = useMemo(() => stats.records.filter((x) => x.label !== "1RM estimado"), [stats]);
  const estimates = useMemo(() => stats.records.filter((x) => x.label === "1RM estimado"), [stats]);
  const prev = useMemo(() => {
    if (tab !== "Painel") return null;
    const p = previous(range);
    return p ? { p, x: analyze(filter(rows, p, f), f) } : null;
  }, [rows, range, f, tab]);
  const list = older ? selected.slice().reverse() : selected;
  const selectedAxis = stats.series.has(axis) ? axis : [...stats.series.keys()][0];
  const trend = stats.series.get(selectedAxis) ?? [];
  const change = (v: Filter) => {
    set({ ...f, ...v });
    turn(0);
  };
  const choices = [...available.moves].filter(([id, name]) =>
    normalize(name + " " + id).includes(normalize(search)),
  );
  const picker = (
    <View style={s.card}>
      <Field label="Buscar exercício no histórico" max={100} value={search} change={find} />
      <Btn t="Todos os exercícios" on={!f.exercise} go={() => change({ exercise: undefined })} />
      {choices.slice(0, search ? choices.length : 12).map(([id, name]) => (
        <Btn
          key={id}
          t={name + " · " + id.slice(0, 5)}
          on={f.exercise === id}
          go={() => {
            change({ exercise: id });
            find("");
            toggle(false);
            top();
          }}
        />
      ))}
      {!search && choices.length > 12 && (
        <Text style={s.muted}>Mostrando os primeiros 12. Refine o nome.</Text>
      )}
    </View>
  );
  const pageNav = (count: number) => (
    <View style={s.row}>
      <Btn
        t="‹ Anterior"
        off={!page}
        go={() => {
          turn(page - 1);
          top();
        }}
      />
      <Text style={s.text}>
        {page + 1} / {Math.max(1, Math.ceil(count / 10))}
      </Text>
      <Btn
        t="Próxima ›"
        off={(page + 1) * 10 >= count}
        go={() => {
          turn(page + 1);
          top();
        }}
      />
    </View>
  );
  return (
    <View style={s.root}>
      <View style={s.bar}>
        <View style={s.row}>
          <Btn t="‹" label="Voltar" go={chosen ? () => choose(undefined) : back} />
          <View style={s.grow}>
            <Text style={s.tag}>FIT SPHERE / EVOLUÇÃO</Text>
            <Text style={s.h}>{chosen ? "Sessão" : tab}</Text>
          </View>
          <Btn t="Sono" label="Sono e check-in" go={sleep} />
          <Btn t="Body" go={body} />
        </View>
        {!chosen && (
          <View style={s.row}>
            {tabs.map((t) => (
              <Btn key={t} t={t} on={t === tab} go={() => go(t)} />
            ))}
          </View>
        )}
      </View>
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
        {chosen ? (
          <Details x={chosen} />
        ) : (
          <>
            <View style={s.row}>
              <Text style={[s.muted, s.grow]}>
                {loading
                  ? "Atualizando…"
                  : remote
                    ? "Cópia de " + new Date(remote.at).toLocaleString("pt-BR")
                    : "Histórico local"}
              </Text>
              <Btn t="Atualizar" off={loading} go={() => void refresh()} />
            </View>
            {!!status && <Text style={s.muted}>{status}</Text>}
            {tab === "Calendário" ? (
              <Agenda rows={rows} plan={plan} open={open} />
            ) : (
              <>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ gap: 6 }}
                >
                  {ranges.map((n, i) => (
                    <Btn
                      key={n}
                      t={["7 dias", "30 dias", "90 dias", "6 meses", "1 ano", "Tudo"][i]}
                      on={!custom && range.from === period(day(new Date()), n).from}
                      go={() => {
                        setCustom(false);
                        setRange(period(day(new Date()), n));
                        turn(0);
                      }}
                    />
                  ))}
                  <Btn t="Intervalo" on={custom} go={() => setCustom(true)} />
                </ScrollView>
                {custom && (
                  <View style={s.row}>
                    {(["from", "to"] as const).map((k) => (
                      <View style={s.grow} key={k}>
                        <Field
                          label={(k === "from" ? "De" : "Até") + " · AAAA-MM-DD"}
                          max={10}
                          value={range[k]}
                          change={(x) => {
                            turn(0);
                            setRange({ ...range, [k]: x });
                          }}
                        />
                      </View>
                    ))}
                  </View>
                )}
                <Text style={s.muted}>
                  {valid
                    ? (range.from ? short(range.from) : "Início disponível") +
                      " — " +
                      short(range.to) +
                      (range.to >= day(new Date()) ? " · Período em curso" : "")
                    : "Revise as datas."}
                </Text>
                <View style={s.row}>
                  <Btn t={filters ? "Fechar filtros" : "Pesquisar e filtrar"} go={() => toggle(!filters)} />
                  {Object.values(f).some(Boolean) && (
                    <Btn
                      t="Limpar"
                      go={() => {
                        set({});
                        turn(0);
                      }}
                    />
                  )}
                </View>
                {Object.values(f).some(Boolean) && (
                  <Text style={s.tag}>
                    {[
                      f.query,
                      f.exercise && available.moves.get(f.exercise),
                      f.group,
                      f.plan && available.plans.get(f.plan),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                )}
                {filters && (
                  <>
                    <View style={s.card}>
                      <Field
                        label="Sessão, ficha ou nota"
                        max={120}
                        value={f.query}
                        change={(query) => change({ query })}
                      />
                      <Text style={s.tag}>FICHA</Text>
                      {[...available.plans].map(([id, name]) => (
                        <Btn
                          key={id}
                          t={name}
                          on={f.plan === id}
                          go={() => change({ plan: f.plan === id ? undefined : id })}
                        />
                      ))}
                      <Text style={s.tag}>MÚSCULO PRINCIPAL</Text>
                      <View style={s.row}>
                        {[...available.groups].map((group) => (
                          <Btn
                            key={group}
                            t={group}
                            on={group === f.group}
                            go={() => change({ group: f.group === group ? undefined : group })}
                          />
                        ))}
                      </View>
                    </View>
                    {picker}
                  </>
                )}
                {!selected.length && (
                  <Text style={s.muted}>
                    Nenhuma sessão neste recorte. Experimente outro período ou registre um treino.
                  </Text>
                )}
                {tab === "Painel" && (
                  <>
                    <View style={[s.card, { backgroundColor: c.green }]}>
                      <Text style={[s.tag, { color: c.background }]}>TREINOS REALIZADOS</Text>
                      <Text style={{ color: c.background, fontSize: 44, fontWeight: "900" }}>
                        {stats.count}
                      </Text>
                      <Text style={{ color: c.background }}>
                        {countLabel(stats.days,"dia ativo","dias ativos")} · {countLabel(stats.streak,"semana ativa consecutiva","semanas ativas consecutivas")} até a última com
                        treino
                      </Text>
                    </View>
                    <View style={s.row}>
                      <Tile
                        title="Volume externo"
                        value={stats.volume == null ? "—" : fmt(stats.volume) + " kg"}
                      />
                      <Tile title="Séries concluídas" value={stats.sets} />
                      <Tile title="Duração disponível" value={stats.timed ? formatTime(stats.time) : "—"} />
                      <Tile title="Aquecimentos" value={stats.warmups} />
                    </View>
                    <Text style={s.muted}>
                      Somente sessões encerradas com séries concluídas.{" "}
                      {selected.filter((x) => x.pending).length} pendentes de envio. Duração da sessão
                      inteira, descontando pausas conhecidas. Volume sem aquecimentos.
                    </Text>
                    {prev && (
                      <View style={s.card}>
                        <Text style={s.tag}>
                          COMPARAÇÃO · {short(prev.p.from)} – {short(prev.p.to)}
                        </Text>
                        <Text style={s.text}>Sessões · {compare(stats.count, prev.x.count)}</Text>
                        <Text style={s.text}>Séries · {compare(stats.sets, prev.x.sets)}</Text>
                        {stats.volume != null && prev.x.volume != null && (
                          <Text style={s.text}>Volume (kg) · {compare(stats.volume, prev.x.volume)}</Text>
                        )}
                        <Text style={s.muted}>A cobertura depende dos registros disponíveis.</Text>
                      </View>
                    )}
                    <View style={s.row}>
                      <Btn t="Recordes" go={() => go("Recordes")} />
                      <Btn t="Distribuição muscular" go={() => go("Músculos")} />
                      <Btn t="Fit Sphere Body" on go={body} />
                    </View>
                    {[stats.weeks, stats.months].map(
                      (m, i) =>
                        !!m.size && (
                          <Chart
                            key={i + JSON.stringify([range, f])}
                            title={i ? "Sessões por mês" : "Sessões por semana"}
                            points={[...m].map(([k, value]) => ({
                              date: i ? k.slice(5) + "/" + k.slice(0, 4) : short(k),
                              value,
                            }))}
                          />
                        ),
                    )}
                  </>
                )}
                {tab === "Histórico" && (
                  <>
                    <Btn
                      t={older ? "Mais antigos primeiro" : "Mais recentes primeiro"}
                      go={() => {
                        order(!older);
                        turn(0);
                      }}
                    />
                    {list.slice(page * 10, page * 10 + 10).map((x) => (
                      <SessionCard key={x.run.id} x={x} open={() => open(x)} />
                    ))}
                    {pageNav(list.length)}
                  </>
                )}
                {tab === "Exercício" &&
                  (!f.exercise ? (
                    !filters && picker
                  ) : (
                    <>
                      <Btn t="Trocar exercício" go={() => change({ exercise: undefined })} />
                      <Text style={s.h}>
                        {countLabel(stats.count,"sessão","sessões")} · {countLabel(stats.days,"dia")}
                      </Text>
                      <View style={s.row}>
                        {[...stats.series.keys()].map((k) => (
                          <Btn key={k} t={k} on={selectedAxis === k} go={() => plot(k)} />
                        ))}
                      </View>
                      <Chart
                        key={JSON.stringify([range, f, selectedAxis])}
                        title={selectedAxis ?? "Série"}
                        points={trend.map((x) => ({ date: when(x.session), value: x.value }))}
                        open={(i) => open(trend[i].session)}
                      />
                      <Text style={s.muted}>
                        Melhor valor de trabalho por sessão. Repetições e carga podem vir de séries distintas.
                        Consulte os detalhes para esforço e notas.
                      </Text>
                      {list.slice(page * 10, page * 10 + 10).map((x) => (
                        <Pressable
                          key={x.run.id}
                          accessibilityRole="button"
                          onPress={() => open(x)}
                          style={s.card}
                        >
                          <Text style={s.tag}>
                            {when(x)} · {sync(x)}
                          </Text>
                          {x.run.items
                            .filter((i) => i.exerciseId === f.exercise)
                            .flatMap((i) =>
                              i.sets
                                .filter((v) => v.done)
                                .map((v) => (
                                  <Text key={v.id} style={s.text}>
                                    {detail(v.data)}
                                  </Text>
                                )),
                            )}
                        </Pressable>
                      ))}
                      {pageNav(list.length)}
                    </>
                  ))}
                {(tab === "Recordes" || tab === "Exercício") && (
                  <Text style={s.muted}>
                    1RM estimado por Brzycki apenas com carga externa, 2–10 repetições e RIR zero. É uma
                    aproximação matemática, sem garantia ou indicação de tentativa máxima.
                  </Text>
                )}
                {tab === "Recordes" && (
                  <>
                    <Text style={s.h}>Melhores marcas do período</Text>
                    <Text style={s.muted}>
                      Apenas séries de trabalho. Escolha Tudo para consultar todo o histórico disponível.
                      Empates mantêm a primeira ocorrência.
                    </Text>
                    {!records.length && <Text style={s.muted}>Sem séries elegíveis.</Text>}
                    {records.slice(page * 10, page * 10 + 10).map((x, n) => (
                      <Pressable
                        key={n}
                        accessibilityRole="button"
                        style={s.card}
                        onPress={() => open(x.session)}
                      >
                        <Text style={s.tag}>
                          {x.label} · {x.name}
                        </Text>
                        <Text style={s.title}>
                          {fmt(x.value)} {x.unit}
                        </Text>
                        <Text style={s.muted}>
                          {when(x.session)} · {sync(x.session)} ›
                        </Text>
                      </Pressable>
                    ))}
                    {pageNav(records.length)}
                    {!!estimates.length && (
                      <>
                        <Text style={s.h}>Estimativas de 1RM • separadas das marcas medidas</Text>
                        {estimates.slice(page * 10, page * 10 + 10).map((x) => (
                          <Btn
                            key={x.exercise}
                            t={x.name + " · ≈ " + fmt(x.value) + " kg · " + when(x.session)}
                            go={() => open(x.session)}
                          />
                        ))}
                      </>
                    )}
                  </>
                )}
                {tab === "Músculos" && (
                  <>
                    <Text style={s.muted}>
                      Participações secundárias são contadas à parte. Sem aquecimento. Frequência em dias de
                      trabalho direto por semana iniciada na segunda-feira.
                    </Text>
                    {[...stats.groups].map(([k, v]) => (
                      <View key={k} style={s.card}>
                        <Text style={s.h}>{k}</Text>
                        <Text style={s.text}>
                          {v.direct} diretas · {v.secondary} secundárias
                        </Text>
                        {[...v.weekly]
                          .reverse()
                          .slice(page * 10, page * 10 + 10)
                          .map(([wk, w]) => (
                            <Text style={s.muted} key={wk}>
                              {short(wk)} · {w.direct} diretas · {w.secondary} sec. · {countLabel(w.days.size,"dia")}
                            </Text>
                          ))}
                      </View>
                    ))}
                    {pageNav(Math.max(0, ...[...stats.groups.values()].map((v) => v.weekly.size)))}
                  </>
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
