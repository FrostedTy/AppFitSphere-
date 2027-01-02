import React, { useCallback, useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { AdjustCard } from "../components/AdjustCard";
import { FoodWeekCard } from "../components/FoodWeekCard";
import { GoalsCard } from "../components/GoalsCard";
import { MealEditor } from "../components/MealEditor";
import { MealIdeas } from "../components/MealIdeas";
import { Btn, s } from "../components/PlanEditor";
import { WaterCard } from "../components/WaterCard";
import { readBarcode } from "../services/nutrition";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { localTime } from "../utils/body";
import {
  dayOf,
  goalsDraft,
  completeNote,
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
  type Favorite,
  type GoalsDraft,
  type Macro,
  type Meal,
} from "../utils/meals";
import { lookFirst, toBuy } from "../utils/pantry";

const number = (n: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(n);
const tint: Record<Macro, string> = {
  calories: c.text,
  proteinGrams: c.green,
  carbohydratesGrams: c.orange,
  fatGrams: c.blue,
};
type Editing = { meal?: Meal; copy?: Meal | Favorite; recipe?: Dish };

export function NutritionScreen({
  token,
  db,
  onBack,
  pantry,
  shopping,
  recipes,
  menu,
}: {
  token: string;
  db: TrainingService;
  onBack: () => void;
  pantry: () => void;
  shopping: () => void;
  recipes: () => void;
  menu: () => void;
}) {
  const [, redraw] = useState(0);
  // null follows the calendar, so the screen does not stay on yesterday after midnight.
  const [picked, pick] = useState<string | null>(null);
  const [loading, setLoading] = useState(false),
    [offline, setOffline] = useState(false),
    [error, fail] = useState(""),
    [message, say] = useState("");
  const [editing, edit] = useState<Editing | null>(null),
    [asking, ask] = useState(""),
    [goals, editGoals] = useState<GoalsDraft | null>(null);
  const [noticed, notice] = useState(() => !!db.read("meals-notice"));
  const today = dayOf(new Date()),
    day = picked ?? today;
  const book = db.meals.read(),
    rows = db.meals.onDay(day),
    known = db.meals.known(day),
    sums = totals(rows),
    gaps = incomplete(sums),
    marked = !!book.completeDays?.includes(day);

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
  useEffect(() => void db.pantry.refresh().catch(() => {}), [db]);
  useEffect(() => void db.recipes.refresh().catch(() => {}), [db]);
  useEffect(() => void db.menu.refresh().catch(() => {}), [db]);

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
  const recheck = (...days: string[]) => completeNote(db.meals.read().completeDays, days);
  const waiting = book.queue.length,
    home = db.pantry.read(),
    look = lookFirst(home.items, today).length,
    missing = toBuy(home.items).buy.length;
  const openGoals = () => book.goals && editGoals(goalsDraft(book.goals));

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

        {home.ready && (
          <Btn
            t={"O que tenho em casa" + (look ? " · " + look + " para olhar" : "")}
            label={"O que tenho em casa" + (look ? ". " + look + (look === 1 ? " item para olhar primeiro" : " itens para olhar primeiro") : "")}
            go={pantry}
          />
        )}
        {home.ready && (
          <Btn
            t={"Lista de compras" + (missing ? " · " + missing : "")}
            label={"Lista de compras" + (missing ? ". " + missing + (missing === 1 ? " item" : " itens") + " para comprar" : "")}
            go={shopping}
          />
        )}
        {db.recipes.read().ready && <Btn t="Minhas receitas" go={recipes} />}
        {db.menu.read().ready && <Btn t="Minha semana" label="Minha semana. Planejar refeições e gerar compras" go={menu} />}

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
            {marked ? (
              <>
                <Text style={{ color: c.green, fontSize: 15, lineHeight: 21 }}>
                  ✓ Você marcou que registrou tudo o que comeu neste dia.
                </Text>
                <Btn
                  t="Desmarcar"
                  label="Desmarcar este dia como completo"
                  go={() => change(() => db.meals.markDay(day, false), "Dia desmarcado.")}
                />
              </>
            ) : (
              !!book.completeDays &&
              !!rows.length && (
                <Btn
                  t="Registrei tudo o que comi neste dia"
                  go={() => change(() => db.meals.markDay(day, true), "Dia marcado como completo.")}
                />
              )
            )}
          </View>
        )}

        {day === today && (
          <MealIdeas db={db} today={today} change={change} use={(dish, recipe) => edit(recipe ? { recipe: dish as Favorite } : { copy: dish })} editGoals={openGoals} pantry={pantry} />
        )}
        <WaterCard key={day} db={db} day={day} today={today} change={change} />
        <FoodWeekCard db={db} today={today} change={change} editGoals={openGoals} />
        <GoalsCard db={db} change={change} draft={goals} set={editGoals} />
        <AdjustCard db={db} token={token} today={today} />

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
                  <Text style={s.text}>Excluir esta refeição da sua conta? Não dá para desfazer.{recheck(day)}</Text>
                  <Btn
                    t="Confirmar exclusão"
                    danger
                    go={() => {
                      ask("");
                      change(() => db.meals.remove(x.id), "Refeição excluída." + recheck(day));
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
      </ScrollView>
      {editing && (
        <MealEditor
          {...editing}
          day={editing.copy || editing.recipe ? today : day}
          rows={book.rows}
          favorites={book.favorites}
          lookup={book.barcode ? (code) => readBarcode(token, code) : undefined}
          ai={book.analysis ? { owner: db.owner, token } : undefined}
          close={() => edit(null)}
          save={(dish, at, source, adjusted) => {
            // Errors stay inside the editor, with what was typed.
            if (editing.meal) db.meals.edit(editing.meal.id, dish, at, source);
            else db.meals.add(dish, at, source, adjusted);
            edit(null);
            go(dayOf(at));
            const days = [dayOf(at), ...(editing.meal ? [dayOf(editing.meal.consumedAt)] : [])];
            say((editing.meal ? "Correção salva." : "Refeição salva.") + recheck(...days));
          }}
        />
      )}
    </View>
  );
}
