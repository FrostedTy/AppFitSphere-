import React, { useEffect, useState } from "react";
import { Keyboard, ScrollView, Text, View } from "react-native";
import { CheckRow, Choice, ListBar, OfflineNote, problem, Refused, useItemList } from "../components/ItemList";
import { MealEditor } from "../components/MealEditor";
import { Btn, Field, s } from "../components/PlanEditor";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { avoids } from "../utils/meal-idea";
import {
  blankMenu,
  buyRows,
  changedSince,
  daysOf,
  detailOf,
  dishOfPlan,
  mealName,
  meals,
  MAX_TEXT,
  menuDraft,
  onDay,
  outside,
  pickFavorite,
  planOf,
  recipeFor,
  repeatable,
  shortDay,
  sumText,
  titleOf,
  weekday,
  weekOf,
  WEEKS_AHEAD,
  WEEKS_BACK,
  type BuyRow,
  type Content,
  type MenuDraft,
  type Planned,
} from "../utils/menu";
import { completeNote, dayOf, isLowGoal, kinds, macroKeys, macros, shiftDay, totals, type Dish, type Kind } from "../utils/meals";
import { MAX_ITEMS, mergeRows } from "../utils/pantry";
import { findRecipes, textOf } from "../utils/recipes";

const number = (n: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(n);
const warning = { color: c.orange, fontSize: 14, lineHeight: 20 };
const mealList = meals.map((k): [Kind, string] => [k, kinds[k]]);
const sources: [MenuDraft["from"], string][] = [["recipe", "Receita"], ["favorite", "Favorita"], ["text", "Só um texto"]];

function Editor({
  db,
  days,
  start,
  old,
  changed,
  save,
  remove,
  close,
}: {
  db: TrainingService;
  days: string[];
  start: MenuDraft;
  old?: Planned;
  changed: (dirty: boolean) => void;
  // Throws with what has to be corrected.
  save: (content: Content) => void;
  remove?: () => void;
  close: () => void;
}) {
  const [draft, set] = useState(start),
    [query, search] = useState(""),
    [error, fail] = useState("");
  const change = (patch: Partial<MenuDraft>) => {
    const next = { ...draft, ...patch };
    set(next);
    fail("");
    changed(JSON.stringify(next) !== JSON.stringify(start));
  };
  const recipes = db.recipes.read().items,
    { favorites, avoid = [] } = db.meals.read(),
    chosen = recipes.find((x) => x.id === draft.recipeId),
    found = findRecipes(recipes, query);
  const warned = (name: string) => avoids({ name, portion: null }, avoid) && <Text style={warning}>Tem uma palavra que você pediu para evitar.</Text>;
  return (
    <>
      <Text style={s.muted}>Dia</Text>
      <Choice label="Dia" list={days.map((x) => [x, weekday(x).slice(0, 3) + " " + shortDay(x)])} value={draft.day} pick={(day) => change({ day })} />
      <Text style={s.muted}>Refeição</Text>
      <Choice label="Refeição" list={mealList} value={draft.meal} pick={(meal) => change({ meal })} />
      <Text style={s.muted}>O que você pretende comer</Text>
      <Choice label="Planejar com" list={sources} value={draft.from} pick={(from) => change({ from })} />
      {draft.from === "recipe" && (
        <View style={s.card}>
          {draft.recipeId ? (
            <>
              <Text style={s.h}>{chosen?.name ?? old?.name}</Text>
              {chosen ? warned(textOf(chosen)) : <Text style={warning}>Esta receita foi excluída. Os ingredientes não entram nas compras.</Text>}
              <Btn t="Trocar receita" go={() => change({ recipeId: null })} />
              <View style={s.row}>
                <Field
                  num
                  label="Porções que você vai comer"
                  value={draft.portions}
                  max={5}
                  // Until someone says otherwise, what is prepared follows what is eaten.
                  change={(portions) => change({ portions, ...(draft.cook === draft.portions && { cook: portions }) })}
                />
                <Field num label="Porções a comprar e preparar" value={draft.cook} max={5} change={(cook) => change({ cook })} />
              </View>
              <Text style={s.muted}>
                {chosen ? "A receita rende " + chosen.servings + (chosen.servings === 1 ? " porção. " : " porções. ") : ""}
                Conte outras pessoas em comprar e preparar. Se for sobra de outro dia, use 0.
              </Text>
            </>
          ) : recipes.length ? (
            <>
              {recipes.length > 5 && <Field label="Procurar por nome ou ingrediente" value={query} max={60} change={search} />}
              {found.map((x) => (
                <View key={x.id} style={{ gap: 4 }}>
                  <Btn t={x.name} label={"Escolher receita " + x.name} go={() => change({ recipeId: x.id })} />
                  {warned(textOf(x))}
                </View>
              ))}
              {!found.length && <Text style={s.muted}>Nenhuma receita encontrada.</Text>}
            </>
          ) : (
            <Text style={s.muted}>Você ainda não guardou receitas. Elas ficam em Nutrição, em Minhas receitas.</Text>
          )}
        </View>
      )}
      {draft.from === "favorite" && (
        <View style={s.card}>
          {draft.favorite ? (
            <>
              <Text style={s.h}>{draft.favorite.name}</Text>
              {!!draft.favorite.dish.portion && <Text style={s.text}>{draft.favorite.dish.portion}</Text>}
              {warned(draft.favorite.name)}
              <Text style={s.muted}>O app não conhece os ingredientes, então ela não entra nas compras.</Text>
              <Btn t="Trocar favorita" go={() => change({ favorite: null })} />
            </>
          ) : favorites.length ? (
            favorites.map((x) => (
              <Btn
                key={x.id}
                t={x.name + (x.portion ? " · " + x.portion : "")}
                label={"Escolher favorita " + x.name + (x.portion ? ", " + x.portion : "")}
                go={() => change({ favorite: pickFavorite(x) })}
              />
            ))
          ) : (
            <Text style={s.muted}>Você ainda não tem refeições favoritas. Marque a estrela de uma refeição no diário.</Text>
          )}
        </View>
      )}
      {draft.from === "text" && (
        <Field label="Escreva, por exemplo: almoço fora" value={draft.text} max={MAX_TEXT} change={(text) => change({ text })} />
      )}
      {!!error && (
        <Text accessibilityLiveRegion="assertive" style={{ color: c.red, fontSize: 15 }}>
          {error}
        </Text>
      )}
      <Btn
        t="Salvar na semana"
        on
        go={() => {
          Keyboard.dismiss();
          try {
            save(planOf(draft, recipes, old));
          } catch (e) {
            fail(problem(e));
          }
        }}
      />
      {remove && <Btn t="Tirar da semana" danger go={remove} />}
      <Btn t="Cancelar" label="Cancelar e voltar para a semana" go={close} />
    </>
  );
}

/** The sum of the recipes. Nothing goes to the shopping list before the person confirms. */
function Shopping({
  db,
  days,
  today,
  add,
  close,
}: {
  db: TrainingService;
  days: string[];
  today: string;
  add: (rows: BuyRow[], until: string) => void;
  close: () => void;
}) {
  const [until, upTo] = useState(days[days.length - 1]),
    // Only what the person touched. The rest follows the sum, which may change while this is open.
    [touched, touch] = useState<Record<string, boolean>>({});
  const { items } = db.menu.read(),
    recipes = db.recipes.read().items;
  let rows: BuyRow[] = [],
    failed = "";
  try {
    rows = buyRows(items, recipes, db.pantry.read().items, today, until);
  } catch (e) {
    failed = problem(e);
  }
  const left = outside(items, recipes, today, until),
    code = (x: BuyRow) => x.key + "|" + x.unit,
    on = (x: BuyRow) => x.buy !== 0 && (touched[code(x)] ?? x.missing),
    chosen = rows.filter(on),
    covered = rows.filter((x) => x.buy === 0),
    open = rows.filter((x) => x.buy !== 0);
  return (
    <>
      <Text style={s.text}>Somar as receitas planejadas de hoje até:</Text>
      <Choice label="Somar de hoje até" list={days.map((x) => [x, x === today ? "Hoje" : weekday(x).slice(0, 3) + " " + shortDay(x)])} value={until} pick={upTo} />
      <Text style={s.muted}>
        Desconto só o que tem o mesmo nome, a mesma unidade e quantidade anotada. Item com data passada não conta. Se você já usou algo,
        atualize antes a lista do que tem em casa.
      </Text>
      {!!failed && <Text style={{ color: c.red, fontSize: 15 }}>{failed}</Text>}
      {!!open.length && (
        <View style={s.card}>
          {open.map((x) => (
            <CheckRow
              key={code(x)}
              on={on(x)}
              toggle={() => touch({ ...touched, [code(x)]: !on(x) })}
              title={x.name}
              label={x.name + ". " + sumText(x)}
            >
              <Text style={s.text}>{sumText(x)}</Text>
              {x.notes.map((y) => (
                <Text key={y} style={s.muted}>
                  {y}
                </Text>
              ))}
            </CheckRow>
          ))}
        </View>
      )}
      {!!covered.length && (
        <View style={s.card}>
          <Text style={s.tag}>NÃO FALTA, PELA CONTA</Text>
          {covered.map((x) => (
            <Text key={code(x)} style={s.text}>
              {x.name}: {sumText(x)}
              {x.more ? ". Também há uma parte em colheres, xícaras ou sem quantidade, que não entra na soma." : ""}
            </Text>
          ))}
        </View>
      )}
      {!rows.length && !failed && <Text style={s.text}>Não há receita planejada nesses dias para somar.</Text>}
      {!!left.length && <Text style={warning}>Não sei os ingredientes de: {left.join("; ")}. Confira o que precisa comprar para elas.</Text>}
      {!!rows.length && <Text style={s.muted}>A conta ajuda a comprar, mas não garante que dá para preparar.</Text>}
      <Btn
        t={chosen.length > 1 ? "Pôr " + chosen.length + " nas compras" : "Pôr nas compras"}
        on
        off={!chosen.length}
        go={() => add(chosen, until)}
      />
      <Btn t="Voltar para a semana" go={close} />
    </>
  );
}

function Repeat({ list, db, add, close }: { list: Content[]; db: TrainingService; add: (chosen: Content[]) => void; close: () => void }) {
  const [off, skip] = useState<number[]>([]);
  const recipes = db.recipes.read().items,
    chosen = list.filter((_, i) => !off.includes(i));
  return (
    <>
      <Text style={s.text}>Confira o que você quer repetir da semana anterior.</Text>
      <Text style={s.muted}>O que já está planejado continua como está. Dias que já passaram ficam de fora.</Text>
      <View style={s.card}>
        {list.map((x, i) => (
          <CheckRow
            key={i}
            on={!off.includes(i)}
            toggle={() => skip(off.includes(i) ? off.filter((y) => y !== i) : [...off, i])}
            title={titleOf(x, recipes)}
            label={weekday(x.day) + ", " + mealName(x) + ", " + titleOf(x, recipes)}
          >
            <Text style={s.muted}>
              {[weekday(x.day) + " " + shortDay(x.day), mealName(x), detailOf(x, recipes)].filter(Boolean).join(" · ")}
            </Text>
          </CheckRow>
        ))}
      </View>
      <Btn t={chosen.length > 1 ? "Repetir " + chosen.length + " refeições" : "Repetir"} on off={!chosen.length} go={() => add(chosen)} />
      <Btn t="Voltar para a semana" go={close} />
    </>
  );
}

/** Only when asked for, next to the goals of the person, and never as a verdict. */
function PlannedTotal({ db, rows }: { db: TrainingService; rows: Planned[] }) {
  const { goals, lowGoal } = db.meals.read(),
    recipes = db.recipes.read().items,
    sums = totals(rows.map((x) => dishOfPlan(x, recipes))),
    gaps = macroKeys.filter((k) => sums[k].missing);
  if (isLowGoal(goals?.calories, lowGoal)) return null;
  return (
    <View style={{ gap: 4 }}>
      {macroKeys.map((k) => (
        <Text key={k} style={s.muted}>
          {macros[k].label} no plano: {sums[k].sum === null ? "não informado" : number(sums[k].sum) + " " + macros[k].unit}
          {goals?.[k] ? " · sua meta " + number(goals[k]) + " " + macros[k].unit : ""}
        </Text>
      ))}
      {!!gaps.length && (
        <Text style={s.muted}>Incompleto: há item sem {gaps.map((k) => macros[k].label.toLowerCase()).join(", ")}.</Text>
      )}
    </View>
  );
}

type Open =
  | { view: "edit"; start: MenuDraft; id?: string }
  | { view: "shop" }
  | { view: "repeat"; list: Content[] };
/** What the person intends to eat. It starts empty, and the app never fills it in or registers a meal by itself. */
export function MenuScreen({ db, back }: { db: TrainingService; back: () => void }) {
  const today = dayOf(new Date()),
    thisWeek = weekOf(today);
  const [shift, move] = useState(0),
    [opened, open] = useState<Open | null>(null),
    [dirty, touch] = useState(false),
    [summing, sum] = useState(false),
    [eating, eat] = useState<{ plan: Planned; dish: Dish } | null>(null);
  const book = db.menu.read(),
    recipes = db.recipes.read().items,
    monday = shiftDay(thisWeek, shift * 7),
    days = daysOf(monday),
    ahead = days.filter((x) => x >= today),
    old = opened?.view === "edit" ? book.items.find((x) => x.id === opened.id) : undefined;
  const stop = () => {
    open(null);
    touch(false);
  };
  const list = useItemList<Planned>({
    store: db.menu,
    db,
    // Leaving the editor goes back to the week, not to the diary.
    back: opened ? () => {} : back,
    unsaved: dirty,
    clear: () => {
      if (opened) stop();
      else {
        move(0);
        sum(false);
      }
    },
    inner: () => {
      if (!opened || opened.view === "edit") return false;
      stop();
      list.quiet();
      list.top();
      return true;
    },
  });
  // The sums need the recipes and the lists as they are now.
  useEffect(() => {
    void db.recipes.refresh().catch(() => {});
    void db.pantry.refresh().catch(() => {});
  }, [db]);
  const show = (next: Open) => {
    touch(false);
    open(next);
    list.quiet();
    list.top();
  };
  const go = (n: number) => {
    move(n);
    list.quiet();
  };
  const planned = book.items.some((x) => ahead.includes(x.day) && x.state === "planned" && x.recipeId && x.cook),
    again = opened ? [] : repeatable(book.items, monday, today),
    shopping = !!db.pantry.read().ready;
  let changed: ReturnType<typeof changedSince> = null;
  try {
    changed = shopping && !opened ? changedSince(db.menu.last(), book.items, recipes, db.pantry.read().items, today) : null;
  } catch {
    // An amount too large to buy. The sum itself explains it.
  }
  const title = !opened ? "Minha semana" : opened.view === "shop" ? "Gerar compras" : opened.view === "repeat" ? "Repetir semana" : opened.id ? "Mudar refeição" : "Planejar refeição";
  const low = isLowGoal(db.meals.read().goals?.calories, db.meals.read().lowGoal);

  return (
    <View style={s.root}>
      <ListBar title={title} list={list} />
      <ScrollView ref={list.scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {opened?.view === "edit" ? (
          <Editor
            db={db}
            days={days}
            start={opened.start}
            old={old}
            close={list.exit}
            changed={(now) => {
              touch(now);
              list.leave(false);
            }}
            save={(content) => {
              if (opened.id) db.menu.edit(opened.id, content);
              else db.menu.add([content]);
              stop();
              list.change(() => {}, "Semana salva.");
            }}
            remove={
              old &&
              (() => {
                if (list.change(() => db.menu.remove(old.id), titleOf(old, recipes) + " saiu da semana.", [old])) stop();
              })
            }
          />
        ) : opened?.view === "shop" && ahead.length ? (
          <Shopping
            db={db}
            days={ahead}
            today={today}
            close={list.exit}
            add={(chosen, until) => {
              const rows = mergeRows(
                chosen.map((x) => ({ name: x.name, amount: x.buy, unit: x.unit })),
                db.pantry.read().items,
              ).filter((x) => !x.id || x.added);
              const done = list.change(
                () => {
                  if (rows.length) db.pantry.buy(rows, MAX_ITEMS);
                  db.menu.summed(today, until);
                },
                rows.length ? "Compras atualizadas: " + rows.map((x) => x.name).join(", ") + "." : "Tudo isso já está na lista de compras.",
              );
              if (done) stop();
              list.top();
            }}
          />
        ) : opened?.view === "repeat" ? (
          <Repeat
            list={opened.list}
            db={db}
            close={list.exit}
            add={(chosen) => {
              if (list.change(() => db.menu.add(chosen), chosen.length === 1 ? "1 refeição repetida." : chosen.length + " refeições repetidas.")) stop();
              list.top();
            }}
          />
        ) : (
          <>
            <OfflineNote list={list} />
            <View style={[s.row, { flexWrap: "nowrap", justifyContent: "space-between" }]}>
              <Btn t="‹" label="Semana anterior" off={shift <= -WEEKS_BACK} go={() => go(shift - 1)} />
              <View style={{ flex: 1 }}>
                <Text accessibilityLiveRegion="polite" style={[s.h, { textAlign: "center" }]}>
                  {shift === 0 ? "Esta semana" : shift === 1 ? "Próxima semana" : shift === -1 ? "Semana passada" : "Semana"}
                </Text>
                <Text style={[s.muted, { textAlign: "center" }]}>
                  {shortDay(days[0])} a {shortDay(days[6])}
                </Text>
              </View>
              <Btn t="›" label="Próxima semana" off={shift >= WEEKS_AHEAD} go={() => go(shift + 1)} />
            </View>
            {shift !== 0 && <Btn t="Voltar para esta semana" go={() => go(0)} />}
            {changed && (
              <View style={[s.card, { borderColor: c.orange }]}>
                <Text style={s.h}>Algo mudou desde a última conta das compras</Text>
                {!!changed.more.length && <Text style={s.text}>Pode faltar: {changed.more.join(", ")}.</Text>}
                {!!changed.less.length && (
                  <Text style={s.text}>
                    A semana pede menos de: {changed.less.join(", ")}. O app não tira nada das compras. Se quiser, diminua lá.
                  </Text>
                )}
                <Btn
                  t="Refazer a conta"
                  on
                  go={() => {
                    // The last sum may have gone up to another week.
                    move(Math.round((Date.parse(weekOf(db.menu.last()!.until)) - Date.parse(thisWeek)) / 604800000));
                    show({ view: "shop" });
                  }}
                />
                <Btn
                  t="Está certo assim"
                  go={() => list.change(() => db.menu.summed(today, db.menu.last()!.until), "Tudo bem. A lista de compras não mudou.")}
                />
              </View>
            )}
            {planned && shopping && <Btn t="Gerar compras" label="Gerar compras das receitas planejadas" on go={() => show({ view: "shop" })} />}
            {!!again.length && <Btn t="Repetir semana anterior" go={() => show({ view: "repeat", list: again })} />}
            {book.items.some((x) => days.includes(x.day)) &&
              (low ? null : (
                <Btn t={summing ? "Esconder valores planejados" : "Ver valores planejados"} on={summing} go={() => sum(!summing)} />
              ))}
            {days.map((day) => {
              const rows = onDay(book.items, day);
              // Nothing to do in an empty day that passed, and nothing to remind either.
              if (!rows.length && day < today && shift === 0) return null;
              return (
                <View key={day} style={[s.card, day === today && { borderColor: c.green }]}>
                  <View style={[s.row, { flexWrap: "nowrap", justifyContent: "space-between" }]}>
                    <Text accessibilityRole="header" style={[s.h, { flex: 1 }]}>
                      {weekday(day)}, {shortDay(day)}
                      {day === today ? " · hoje" : ""}
                    </Text>
                    <Btn
                      t="＋"
                      label={"Planejar refeição em " + weekday(day) + ", " + shortDay(day)}
                      go={() => show({ view: "edit", start: blankMenu(day, recipes.length ? "recipe" : "text") })}
                    />
                  </View>
                  {!rows.length && <Text style={s.muted}>Nada planejado.</Text>}
                  {rows.map((x) => {
                    const name = titleOf(x, recipes),
                      detail = detailOf(x, recipes),
                      recipe = recipeFor(x, recipes);
                    return (
                      <View key={x.id} style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                        <Text style={s.muted}>{mealName(x)}</Text>
                        <Text style={s.h}>{name}</Text>
                        {!!detail && <Text style={s.text}>{detail}</Text>}
                        {avoids({ name: recipe ? textOf(recipe) : x.name, portion: null }, db.meals.read().avoid ?? []) && (
                          <Text style={warning}>Tem uma palavra que você pediu para evitar.</Text>
                        )}
                        <Refused text={book.queue.find((j) => j.id === x.id)?.refused} />
                        {x.state === "eaten" && <Text style={{ color: c.green, fontSize: 15 }}>✓ Você registrou no diário</Text>}
                        <View style={s.row}>
                          {x.state === "eaten" ? (
                            <Btn
                              t="Tirar marca"
                              label={"Tirar a marca de registrado de " + name}
                              go={() =>
                                list.change(() => db.menu.mark(x.id, "planned"), "Marca retirada. O diário não mudou: se precisar, corrija a refeição lá.")
                              }
                            />
                          ) : (
                            day <= today && (
                              <Btn t="Comi isso" label={"Comi isso: " + name + ". Abre o rascunho do diário"} go={() => eat({ plan: x, dish: dishOfPlan(x, recipes) })} />
                            )
                          )}
                          <Btn t="Mudar" label={"Mudar " + name + ", " + weekday(day)} go={() => show({ view: "edit", start: menuDraft(x), id: x.id })} />
                        </View>
                      </View>
                    );
                  })}
                  {summing && !!rows.length && <PlannedTotal db={db} rows={rows} />}
                </View>
              );
            })}
            <View style={s.card}>
              <Text style={s.tag}>SOBRE A SEMANA</Text>
              <Text style={s.muted}>
                Você escolhe. O app não preenche a semana, não monta dieta e não diz se ela está certa. Planejado não é registrado: só entra no
                diário quando você tocar em Comi isso e conferir. Semanas com mais de 60 dias são apagadas da sua conta.
              </Text>
            </View>
          </>
        )}
      </ScrollView>
      {eating && (
        <MealEditor
          title="Comi isso"
          recipe={recipeFor(eating.plan, recipes) ? eating.dish : undefined}
          copy={recipeFor(eating.plan, recipes) ? undefined : { ...eating.dish, id: eating.plan.id }}
          day={eating.plan.day}
          rows={db.meals.read().rows}
          favorites={[]}
          close={() => eat(null)}
          save={(x, at, source, adjusted) => {
            // Errors stay inside the editor, with what was typed.
            db.meals.add(x, at, source, adjusted);
            const { id } = eating.plan;
            eat(null);
            list.change(
              () => db.menu.mark(id, "eaten"),
              "Refeição salva no diário." + completeNote(db.meals.read().completeDays, [dayOf(at)]),
            );
          }}
        />
      )}
    </View>
  );
}
