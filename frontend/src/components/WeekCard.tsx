import React, { useState } from "react";
import { Text, View } from "react-native";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { days, type Block, type Plan } from "../utils/plans";
import { dayName, onDay, type Free, type WeekState } from "../utils/week";
import { Btn, s } from "./ui";

const list = (xs: string[]) => xs.join(", ").toLowerCase();
/** Missed workouts of this week and the day that keeps failing. Only a confirmation changes the plan. */
export function WeekCard({
  db,
  plan,
  week,
  start,
  reminders,
}: {
  db: TrainingService;
  plan: Plan;
  week: WeekState;
  start: (b: Block) => void;
  reminders: () => void;
}) {
  const [picking, pick] = useState<string>(),
    [target, aim] = useState<{ key: string; to: number }>(),
    [undoing, ask] = useState(false),
    [busy, lock] = useState(false),
    [error, fail] = useState("");
  const { missed, fitted, habit, moved, weekday } = week;
  const [first, ...more] = missed;
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      lock(false);
      aim(undefined);
      ask(false);
    }
  }
  const choose = (values: Parameters<typeof db.week.choose>[2]) => {
    pick(undefined);
    db.week.choose(week.planId, week.start, values);
  };
  const option = ({ day, repeats }: Free, i: number) =>
    days[day - 1] + (repeats.length ? " · repete " + list(repeats) : i === 0 ? " · sugerido" : "");
  const later = first?.free.filter((x) => x.day > weekday) ?? [];
  const best = first?.free[0];
  const name = (id: string) => plan.workouts.find((w) => w.id === id)?.name ?? "O treino";
  if (!first && !fitted.length && !habit && !moved && !error) return null;
  return (
    <View style={s.card}>
      <Text style={s.tag}>SUA SEMANA</Text>
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: c.red, fontSize: 15 }}>
          {error}
        </Text>
      )}
      {moved && (
        <>
          <Text style={s.text}>
            {name(moved.workoutId)} passou de {dayName(moved.from)} para {dayName(moved.to)} na ficha.
          </Text>
          <Text style={s.muted}>Os lembretes não mudam sozinhos.</Text>
          {undoing ? (
            <>
              <Text style={s.text}>Voltar {name(moved.workoutId)} para {dayName(moved.from)}?</Text>
              <View style={s.row}>
                <Btn t="Cancelar" off={busy} go={() => ask(false)} />
                <Btn t="Confirmar" on off={busy} go={() => void run(() => db.loads.undoDay(week.planId, moved))} />
              </View>
            </>
          ) : (
            <View style={s.row}>
              <Btn t="Ver lembretes" go={reminders} />
              <Btn t="Desfazer" label={"Desfazer: voltar para " + dayName(moved.from)} off={busy} go={() => ask(true)} />
              <Btn t="Fechar" label="Fechar o aviso da troca de dia" off={busy} go={() => db.week.close(moved.id)} />
            </View>
          )}
        </>
      )}
      {fitted.map((x) => (
        <View key={x.key} style={{ gap: 8 }}>
          <Text style={s.text}>
            {x.block.name}: {x.to === weekday ? "encaixado para hoje" : "encaixado para " + dayName(x.to)}
          </Text>
          <View style={s.row}>
            <Btn
              t={x.to === weekday ? "Iniciar " + x.block.name : "Fazer hoje"}
              label={"Iniciar " + x.block.name + " agora"}
              on={x.to === weekday}
              go={() => start(x.block)}
            />
            <Btn t="Mudar" label={"Mudar o dia de " + x.block.name} go={() => choose({ [x.key]: null })} />
          </View>
        </View>
      ))}
      {first && (
        <>
          <Text style={s.h}>
            {first.block.name} está sem registro {onDay(first.day)}
          </Text>
          <Text style={s.muted}>
            {best
              ? best.repeats.length
                ? "Os dias livres desta semana ficam ao lado de outro treino de " + list(best.repeats) + "."
                : "Sugestão: " +
                  (best.day === weekday ? "hoje" : dayName(best.day)) +
                  ", dia livre que não repete músculos em dias seguidos."
              : "Não sobrou dia livre nesta semana. Tudo bem seguir a ficha."}
            {week.plannedToday
              ? " Hoje a ficha já tem " + week.plannedToday + "."
              : week.trainedToday
                ? " Você já treinou hoje."
                : ""}{" "}
            Encaixar não muda a ficha.
          </Text>
          <View style={s.row}>
            <Btn t="Fazer hoje" on={best?.day === weekday} go={() => start(first.block)} />
            <Btn
              t="Deixar para outro dia"
              off={!later.length}
              go={() => pick(picking === first.key ? undefined : first.key)}
            />
            <Btn t="Pular" label={"Pular " + first.block.name + " nesta semana"} go={() => choose({ [first.key]: "skip" })} />
          </View>
          {picking === first.key && (
            <View style={s.row}>
              {later.map((x) => (
                <Btn
                  key={x.day}
                  t={option(x, first.free.indexOf(x))}
                  on={x === best && !x.repeats.length}
                  go={() => choose({ [first.key]: x.day })}
                />
              ))}
            </View>
          )}
          {more.length > 0 && (
            <>
              <Text style={s.muted}>
                Também sem registro: {more.map((x) => x.block.name + " (" + dayName(x.day) + ")").join(", ")}.
              </Text>
              <Btn
                t="Pular todos"
                go={() => choose(Object.fromEntries(missed.map((x) => [x.key, "skip" as const])))}
              />
            </>
          )}
          {week.stale && <Text style={s.muted}>Treinou por outro aparelho? Conecte-se para atualizar.</Text>}
        </>
      )}
      {habit && (
        <>
          <Text style={s.h}>Trocar o dia de {habit.block.name}?</Text>
          <Text style={s.muted}>
            Em {habit.count} das últimas 4 semanas, não há treino registrado {onDay(habit.from)}, o dia de{" "}
            {habit.block.name}.
            {habit.usual ? " Você costuma fazê-lo " + onDay(habit.usual) + "." : ""}
          </Text>
          {target?.key === habit.key ? (
            <>
              <Text style={s.text}>
                Mudar {habit.block.name} de {dayName(habit.from)} para {dayName(target.to)} na ficha? Vale a partir de
                agora.
              </Text>
              <View style={s.row}>
                <Btn t="Cancelar" off={busy} go={() => aim(undefined)} />
                <Btn
                  t="Confirmar"
                  on
                  off={busy}
                  go={() => void run(() => db.loads.moveDay(week.planId, habit.block.id!, habit.from, target.to))}
                />
              </View>
            </>
          ) : (
            <View style={s.row}>
              {habit.free.map((x, i) => (
                <Btn
                  key={x.day}
                  t={option(x, i)}
                  label={"Mudar para " + dayName(x.day)}
                  on={i === 0}
                  go={() => aim({ key: habit.key, to: x.day })}
                />
              ))}
              <Btn t={"Manter " + onDay(habit.from)} go={() => db.week.keep(habit.key, week.start)} />
            </View>
          )}
        </>
      )}
    </View>
  );
}
