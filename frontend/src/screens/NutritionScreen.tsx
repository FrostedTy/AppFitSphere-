import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { GoalsCard } from "../components/GoalsCard";
import { MealAnalysis } from "../components/MealAnalysis";
import { MealEditor } from "../components/MealEditor";
import { Btn, s } from "../components/PlanEditor";
import { WaterCard } from "../components/WaterCard";
import { readBarcode } from "../services/nutrition";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { localTime } from "../utils/body";
import {
  dayOf,
  incomplete,
  kinds,
  macroKeys,
  macros,
  origin,
  sameDish,
  shiftDay,
  showDay,
  totals,
  type Dish,
  type Macro,
  type Meal,
} from "../utils/meals";

const number = (n: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(n);
const tint: Record<Macro, string> = {
  calories: c.text,
  proteinGrams: c.green,
  carbohydratesGrams: c.orange,
  fatGrams: c.blue,
};
type Editing = { meal?: Meal; copy?: Meal };

export function NutritionScreen({ token, db, onBack }: { token: string; db: TrainingService; onBack: () => void }) {
  const [, redraw] = useState(0);
  // null follows the calendar, so the screen does not stay on yesterday after midnight.
  const [picked, pick] = useState<string | null>(null);
  const [loading, setLoading] = useState(false),
    [offline, setOffline] = useState(false),
    [error, fail] = useState(""),
    [message, say] = useState("");
  const [editing, edit] = useState<Editing | null>(null),
    [asking, ask] = useState(""),
    [estimating, estimate] = useState(false);
  const [noticed, notice] = useState(() => !!db.read("meals-notice"));
  const today = dayOf(new Date()),
    day = picked ?? today;
  const book = db.meals.read(),
    rows = db.meals.onDay(day),
    known = db.meals.known(day),
    sums = totals(rows),
    gaps = incomplete(sums);

  useEffect(() => db.listen(() => redraw((n) => n + 1)), [db]);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      await db.meals.refresh(day);
      setOffline(false);
    } catch {
      setOffline(true);
    } finally {
      setLoading(false);
    }
  }, [db, day]);
  useEffect(() => void refresh(), [refresh]);

  const go = (next: string | null) => {
    pick(next === today ? null : next);
    ask("");
    say("");
    fail("");
  };
  // Every local change passes here, so a full device storage is reported instead of ignored.
  const change = (action: () => void, done: string) => {
    say("");
    fail("");
    try {
      action();
      say(done);
      redraw((n) => n + 1);
      return true;
    } catch (e) {
      fail(e instanceof Error ? e.message : "Não foi possível salvar neste aparelho. Confira o espaço disponível.");
      return false;
    }
  };
  const waiting = book.queue.length;

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <View style={[s.row, { flexWrap: "nowrap" }]}>
          <Btn t="‹" label="Voltar" go={onBack} />
          <View style={{ flex: 1 }}>
            <Text style={s.tag}>NUTRIÇÃO</Text>
            <Text accessibilityRole="header" style={s.title}>
              Diário alimentar
            </Text>
          </View>
        </View>

        {!noticed && (
          <View style={s.card}>
            <Text style={s.tag}>ANTES DE COMEÇAR</Text>
            <Text style={s.text}>
              O que você registra aqui fica neste aparelho e na sua conta. Outras contas não têm acesso. Dá para
              corrigir, excluir e baixar tudo.
            </Text>
            <Text style={s.muted}>
              O diário soma o que você informa. Ele não avalia sua alimentação nem substitui um profissional de saúde.
            </Text>
            <Btn
              t="Entendi"
              go={() => {
                db.write("meals-notice", { at: new Date().toISOString() });
                notice(true);
              }}
            />
          </View>
        )}

        <View style={[s.row, { flexWrap: "nowrap", justifyContent: "space-between" }]}>
          <Btn t="‹" label="Dia anterior" go={() => go(shiftDay(day, -1))} />
          <Text style={[s.h, { textAlign: "center", flex: 1 }]}>
            {day === today ? "Hoje" : day === shiftDay(today, -1) ? "Ontem" : showDay(day)}
          </Text>
          <Btn t="›" label="Próximo dia" off={day >= today} go={() => go(shiftDay(day, 1))} />
        </View>
        {day !== today && <Btn t="Voltar para hoje" go={() => go(null)} />}

        <Btn t="＋ Registrar refeição" on go={() => edit({})} />

        {!!message && <Text style={{ color: c.green, fontSize: 14 }}>{message}</Text>}
        {!!error && <Text style={{ color: c.red, fontSize: 14 }}>{error}</Text>}
        {!!waiting && (
          <Text style={{ color: c.orange, fontSize: 14 }}>
            {waiting === 1
              ? "1 alteração salva neste aparelho aguarda envio."
              : waiting + " alterações salvas neste aparelho aguardam envio."}
          </Text>
        )}
        {offline && (
          <View style={{ gap: 8 }}>
            <Text style={s.muted}>
              Não foi possível atualizar agora. Você vê a cópia deste aparelho e pode continuar registrando.
            </Text>
            <Btn t={loading ? "Atualizando…" : "Tentar novamente"} off={loading} go={() => void refresh()} />
          </View>
        )}

        {(known || !!rows.length) && (
          <View style={s.card}>
            <Text style={s.tag}>TOTAL DO DIA</Text>
            <Text style={{ color: c.text, fontSize: 30, fontWeight: "900" }}>
              {rows.length ? (sums.calories.sum === null ? "—" : number(sums.calories.sum)) : "0"}
              <Text style={s.muted}> kcal{book.goals?.calories ? " · meta " + number(book.goals.calories) + " kcal" : ""}</Text>
            </Text>
            <View style={s.row}>
              {macroKeys.slice(1).map((k) => (
                <View key={k} style={{ flexGrow: 1, flexBasis: 90 }}>
                  <Text style={{ color: tint[k], fontSize: 13, fontWeight: "800" }}>{macros[k].label}</Text>
                  <Text style={s.h}>
                    {rows.length ? (sums[k].sum === null ? "—" : number(sums[k].sum!) + " g") : "0 g"}
                  </Text>
                  {!!book.goals?.[k] && <Text style={s.muted}>meta {number(book.goals[k])} g</Text>}
                </View>
              ))}
            </View>
            {!!gaps && <Text style={{ color: c.orange, fontSize: 14, lineHeight: 20 }}>{gaps}</Text>}
          </View>
        )}

        <WaterCard key={day} db={db} day={day} today={today} change={change} />
        <GoalsCard db={db} change={change} />

        {!rows.length && (
          <Text style={s.muted}>
            {known
              ? "Nenhuma refeição registrada neste dia."
              : loading
                ? "Carregando este dia…"
                : "Este dia ainda não foi carregado neste aparelho. Conecte-se para ver o que já existe na sua conta."}
          </Text>
        )}
        {rows.map((x) => {
          const dish: Dish | null = x.name ? { ...x, name: x.name } : null;
          const starred = !!dish && book.favorites.some((f) => sameDish(f, dish));
          const name = x.name ?? "Refeição analisada por foto";
          return (
            <View key={x.id} style={s.card}>
              <View style={{ gap: 4 }}>
                <Text style={s.muted}>
                  {localTime(new Date(x.consumedAt)).slice(11)}
                  {x.kind ? " · " + kinds[x.kind] : ""}
                </Text>
                <Text style={s.h}>{name}</Text>
                {!!x.portion && <Text style={s.text}>{x.portion}</Text>}
              </View>
              <View style={{ gap: 4 }}>
                {macroKeys.map((k) => (
                  <View key={k} style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                    <Text style={s.muted}>{macros[k].label}</Text>
                    <Text style={x[k] === null ? s.muted : s.text}>
                      {x[k] === null ? "não informado" : number(x[k]) + " " + macros[k].unit}
                    </Text>
                  </View>
                ))}
              </View>
              <Text style={s.muted}>Origem: {origin(x)}</Text>
              {asking === x.id ? (
                <View style={{ gap: 8 }}>
                  <Text style={s.text}>Excluir esta refeição da sua conta? Não dá para desfazer.</Text>
                  <Btn
                    t="Confirmar exclusão"
                    danger
                    go={() => {
                      ask("");
                      change(() => db.meals.remove(x.id), "Refeição excluída.");
                    }}
                  />
                  <Btn t="Cancelar" go={() => ask("")} />
                </View>
              ) : (
                <View style={s.row}>
                  <Btn t="Corrigir" label={"Corrigir " + name} go={() => edit({ meal: x })} />
                  {dish && <Btn t="Repetir" label={"Repetir " + name} go={() => edit({ copy: x })} />}
                  {dish && (
                    <Btn
                      t={starred ? "★ Favorita" : "☆ Favoritar"}
                      label={(starred ? "Remover das favoritas: " : "Salvar nas favoritas: ") + name}
                      go={() =>
                        change(
                          () => db.meals.toggleFavorite(dish),
                          starred ? "Removida das favoritas." : "Salva nas favoritas.",
                        )
                      }
                    />
                  )}
                  <Btn t="Excluir" label={"Excluir " + name} danger go={() => ask(x.id)} />
                </View>
              )}
            </View>
          );
        })}

        {book.analysis && (
          <View style={{ gap: 12 }}>
            <Btn
              t={estimating ? "Fechar estimativa por IA" : "Estimar com IA"}
              go={() => estimate((x) => !x)}
            />
            {estimating && (
              <MealAnalysis
                owner={db.owner}
                token={token}
                saved={() => {
                  go(null);
                  void refresh();
                }}
              />
            )}
          </View>
        )}
      </ScrollView>
      {editing && (
        <MealEditor
          {...editing}
          day={editing.copy ? today : day}
          rows={book.rows}
          favorites={book.favorites}
          lookup={book.barcode ? (code) => readBarcode(token, code) : undefined}
          close={() => edit(null)}
          save={(dish, at, source) => {
            // Errors stay inside the editor, with what was typed.
            if (editing.meal) db.meals.edit(editing.meal.id, dish, at, source);
            else db.meals.add(dish, at, source);
            edit(null);
            go(dayOf(at));
            say(editing.meal ? "Correção salva." : "Refeição salva.");
          }}
        />
      )}
    </View>
  );
}
