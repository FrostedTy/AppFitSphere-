import React, { useEffect, useMemo, useState } from "react";
import NetInfo from "@react-native-community/netinfo";
import { AppState, View, Text } from "react-native";
import { randomUUID } from "expo-crypto";
import { apiRequest } from "../services/api";
import type { TrainingService } from "../services/training";
import { days, type Plan, type Block } from "../utils/plans";
import { begin, formatTime, totals, type Cache } from "../utils/execution";
import { countLabel, estimatedMinutes, launchOptions } from "../utils/launch";
import { Btn, s, Field } from "./PlanEditor";
import { Execution, fromPlan } from "./Execution";
import { WeekCard } from "./WeekCard";
import { weekState } from "../utils/week";

export function TrainToday({
  db,
  token,
  reminders,
}: {
  db: TrainingService;
  token: string;
  reminders: () => void;
}) {
  const saved = () => {
    const last = db.read<{ plan: Plan | null }>("launch-plan");
    if (last) return last;
    const cache = db.read<Cache>("cache");
    return cache
      ? { plan: cache.plans.find((p) => p.active && !p.archivedAt) ?? null }
      : null;
  };
  const [snapshot, save] = useState(saved),
    [status, message] = useState("Carregando sua ficha…"),
    [retry, reload] = useState(0);
  const [session, open] = useState<string>(),
    [picker, choose] = useState(false),
    [free, create] = useState(false),
    [name, rename] = useState("");
  const [now, tick] = useState(() => new Date()),
    [revision, refresh] = useState(0);
  const rows = useMemo(() => db.list(), [db, revision]);
  const planRevision = db.planRevision();
  useEffect(() => db.listen(() => refresh((v) => v + 1)), [db]);
  useEffect(() => {
    const timer = setInterval(() => tick(new Date()), 30000);
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        tick(new Date());
        reload((n) => n + 1);
      }
    });
    let offline = false;
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected === false) offline = true;
      if (state.isConnected && offline) {
        offline = false;
        reload((n) => n + 1);
      }
    });
    return () => {
      clearInterval(timer);
      listener.remove();
      unsubscribe();
    };
  }, []);
  useEffect(() => {
    let valid = true;
    save(saved());
    message("Carregando sua ficha…");
    const waiting = setTimeout(() => {
      if (valid) message("Conectando à Beta. O servidor pode estar iniciando.");
    }, 3500);
    (async () => {
      const { plan: head } = await apiRequest<{ plan: { id: string } | null }>(
        "/api/v1/progress/schedule",
        { token },
      );
      const plan = head
        ? await apiRequest<Plan>("/api/v1/plans/" + head.id, { token })
        : null;
      if (valid && db.planRevision() === planRevision) {
        const next = { plan: plan?.active && !plan.archivedAt ? plan : null };
        db.write("launch-plan", next);
        save(next);
        message("");
        if (next.plan?.id) void db.loads.refresh(next.plan.id).catch(() => {});
      }
    })()
      .catch((e) => {
        if (valid) message(e.message);
      })
      .finally(() => clearTimeout(waiting));
    return () => {
      valid = false;
      clearTimeout(waiting);
    };
  }, [db, token, retry, planRevision]);
  useEffect(() => {
    // Offline, the sessions already on this device remain available.
    if (!session) void db.refreshOpen().catch(() => {});
  }, [db, retry, session]);
  const plan = snapshot?.plan ?? null,
    { today, blocks, frequency, weekday } = launchOptions(plan, now);
  const [current, ...others] = rows.filter((x) => !x.run.ended);
  const answer = plan?.id && !current ? db.loads.read(plan.id) : null;
  const week = plan ? weekState(plan, answer, rows, db.week.read(), now) : null;
  const completed = (block: Block) =>
    rows.some(
      ({ run }) =>
        run.ended &&
        run.source?.planId === plan?.id &&
        run.source?.templateId === block.id &&
        new Date(run.started).toDateString() === now.toDateString(),
    );
  function start(b?: Block) {
    try {
      const existing = db.list().find((x) => !x.run.ended);
      const row =
        existing ??
        db.record(
          b && plan
            ? fromPlan(plan, b)
            : begin(
                randomUUID(),
                name.trim() || "Treino avulso",
                [],
                Date.now(),
              ),
        );
      open(row.run.id);
      choose(false);
      create(false);
      rename("");
    } catch (e) {
      message((e as Error).message);
    }
  }
  return (
    <View style={{ gap: 12 }}>
    <View style={s.card}>
      <Text style={s.tag}>{current ? "EM ANDAMENTO" : "TREINO DE HOJE"}</Text>
      <Text style={s.title}>
        {current?.run.name ??
          (today.length === 1
            ? today[0].name
            : (plan?.name ?? (snapshot ? "Nenhuma ficha ativa" : "Sua ficha")))}
      </Text>
      {current ? (
        <>
          <Text style={s.muted}>
            {formatTime(Math.max(0, +now - current.run.started))} ·{" "}
            {countLabel(
              totals(current.run).count,
              "série concluída",
              "séries concluídas",
            )}{" "}
            ·{" "}
            {current.conflict
              ? "Conflito"
              : current.pending.length
                ? "Envio pendente"
                : "Sincronizado"}
          </Text>
          <Btn t="Retomar treino" on go={() => open(current.run.id)} />
          {others.length > 0 && <Text style={s.muted}>Também em andamento nesta conta</Text>}
          {others.map(({ run }) => (
            <Btn
              key={run.id}
              t={
                run.name +
                " · iniciado em " +
                new Date(run.started).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })
              }
              go={() => open(run.id)}
            />
          ))}
        </>
      ) : (
        <>
          {plan && (
            <>
              <Text style={s.text}>
                {plan.name} · {countLabel(frequency, "dia")} por semana
              </Text>
              <Text style={s.muted}>
                {days
                  .map((day, i) => (i + 1 === weekday ? "[" + day + "]" : day))
                  .join("  ")}
              </Text>
              <Text style={s.muted}>
                {today.length === 1
                  ? countLabel(today[0].exercises.length, "exercício") +
                    (estimatedMinutes(today[0]) ? " · estimativa de " + estimatedMinutes(today[0]) + " min" : "")
                  : today.length
                    ? "Escolha um dos treinos de hoje."
                    : week?.fitted.some((x) => x.to === weekday)
                      ? "Você encaixou um treino para hoje. Veja abaixo."
                      : "Dia sem treino programado."}
              </Text>
              {today.length > 0 && (
                <Btn
                  t={
                    today.length === 1 && completed(today[0])
                      ? "Treinar novamente hoje"
                      : "Iniciar treino da ficha"
                  }
                  on
                  off={today.every((b) => !b.exercises.length)}
                  go={() =>
                    today.length === 1 ? start(today[0]) : choose(true)
                  }
                />
              )}
              <Btn
                t="Escolher outro treino da ficha"
                go={() => choose(!picker)}
              />
              {picker &&
                blocks.map((b) => (
                  <Btn
                    key={b.id}
                    t={
                      b.name +
                      " · " +
                      (b.weekdays
                        .slice()
                        .sort((a, c) => a - c)
                        .map((d) => days[d - 1])
                        .join("/") || "Livre") +
                      " · " +
                      countLabel(b.exercises.length, "exercício") +
                      (completed(b) ? " · Realizado hoje" : "")
                    }
                    off={!b.exercises.length}
                    go={() => start(b)}
                  />
                ))}
            </>
          )}
          <Btn t="Novo treino avulso" go={() => create(!free)} />
          {free && (
            <>
              <Field
                label="Nome opcional"
                value={name}
                change={rename}
                max={120}
              />
              <Btn t="Começar treino avulso" on go={() => start()} />
            </>
          )}
        </>
      )}
      {!!status && (
        <Text accessibilityLiveRegion="polite" style={s.muted}>
          {status}
          {snapshot ? " · Cópia local disponível" : ""}
        </Text>
      )}
      {!!status && !status.startsWith("Carregando") && (
        <Btn t="Atualizar ficha" go={() => reload((n) => n + 1)} />
      )}
      {session && (
        <Execution
          training={db}
          token={token}
          initial={session}
          online={[]}
          close={() => open(undefined)}
        />
      )}
    </View>
    {plan && week && <WeekCard db={db} plan={plan} week={week} start={start} reminders={reminders} />}
    </View>
  );
}
