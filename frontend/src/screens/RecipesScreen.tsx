import React, { useEffect, useState } from "react";
import { Keyboard, Pressable, ScrollView, Text, View } from "react-native";
import { Dictate } from "../components/Dictate";
import { Choice, FoodLink, ListBar, OfflineNote, problem, Refused, useItemList } from "../components/ItemList";
import { MealEditor } from "../components/MealEditor";
import { Btn, Field, s } from "../components/PlanEditor";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { appended } from "../utils/dictation";
import { credit } from "../utils/foods";
import { homeNotes, usableAtHome } from "../utils/home-match";
import { avoids } from "../utils/meal-idea";
import { completeNote, dayOf, macroKeys, macros, type Dish, type Macro } from "../utils/meals";
import { amountText, MAX_NAME, MAX_TYPED, mergeRows } from "../utils/pantry";
import {
  addParts,
  blankRecipe,
  dishFor,
  eatenOf,
  findRecipes,
  foodOf,
  gapsOf,
  gramsIn,
  hasFry,
  isFat,
  isSaltOrWater,
  lacks,
  MAX_METHOD,
  MAX_SERVINGS,
  MAX_TITLE,
  partOf,
  partsFrom,
  partText,
  partUnits,
  recipeDraft,
  recipeOf,
  scaled,
  textOf,
  toShop,
  valuesFor,
  type Content,
  type Part,
  type PartDraft,
  type Recipe,
  type RecipeDraft,
} from "../utils/recipes";

const number = (n: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(n);
const summary = (x: Record<Macro, number | null>) =>
  macroKeys.map((k) => macros[k].label + " " + (x[k] === null ? "não informado" : number(x[k]) + " " + macros[k].unit)).join(" · ");
const warning = { color: c.orange, fontSize: 14, lineHeight: 20 };
const portions = (n: number) => n + (n === 1 ? " porção" : " porções");
const attempt = (x: PartDraft): Part | null => {
  try {
    return partOf(x);
  } catch {
    return null;
  }
};

function Values({ recipe }: { recipe: Pick<Content, "servings" | "ingredients" | "readyGrams"> }) {
  const gaps = gapsOf(recipe);
  return (
    <View style={s.card}>
      <Text style={s.tag}>VALORES ESTIMADOS POR PORÇÃO</Text>
      <Text style={s.text}>{summary(valuesFor(recipe, 1 / recipe.servings))}</Text>
      {!!recipe.readyGrams && (
        <Text style={s.muted}>Em 100 g da receita pronta: {summary(valuesFor(recipe, 100 / recipe.readyGrams))}</Text>
      )}
      {!!gaps.length && <Text style={warning}>Por que falta valor: {gaps.join("; ")}.</Text>}
      {hasFry(recipe) && <Text style={warning}>O óleo da fritura ficou de fora. Calorias e gorduras podem ser maiores do que o mostrado.</Text>}
      <Text style={s.muted}>
        Soma dos ingredientes dividida pelas porções. É uma estimativa: marca e preparo mudam o resultado. {credit}
      </Text>
    </View>
  );
}

function PartRow({ part, set, remove }: { part: PartDraft; set: (x: Partial<PartDraft>) => void; remove: () => void }) {
  const [open, show] = useState(false);
  const ready = attempt(part),
    food = foodOf(part),
    need = ready ? lacks(ready) : "";
  const counts: [Part["count"], string][] = [
    ["yes", "Conta nos valores"],
    ["no", "Não conta"],
    ...(isFat(part.name) || (food && isFat(food.name)) || part.count === "fry" ? [["fry", "Fritura, não sei quanto ficou"] as [Part["count"], string]] : []),
  ];
  return (
    <View style={{ gap: 10, borderTopWidth: 1, borderColor: c.border, paddingTop: 12 }}>
      <View style={[s.row, { flexWrap: "nowrap" }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={s.h}>{part.name || "Sem nome"}</Text>
          {!!ready && !!partText(ready) && <Text style={s.text}>{partText(ready)}</Text>}
          <Text style={need || !ready ? warning : s.muted}>
            {!ready
              ? "Confira o nome e as quantidades."
              : part.count === "no"
                ? "Não conta nos valores"
                : part.count === "fry"
                  ? "Fritura, quantidade desconhecida"
                  : need
                    ? "Para contar nos valores, falta " + need
                    : food!.name + ", " + number(gramsIn(ready)!) + " g"}
          </Text>
        </View>
        <Btn t={open ? "Pronto" : "Ajustar"} label={(open ? "Fechar ajuste de " : "Ajustar ") + part.name} on={open} go={() => show(!open)} />
      </View>
      {open && (
        <>
          <Field label="Nome do ingrediente" value={part.name} max={MAX_NAME} change={(name) => set({ name })} />
          <Field label="Quantidade (opcional)" value={part.amount} max={9} num change={(amount) => set({ amount })} />
          <Choice label="Unidade" list={partUnits} value={part.unit} pick={(unit) => set({ unit })} />
          {part.unit !== "g" && part.unit !== "kg" && (
            <Field
              label="Peso dessa quantidade em gramas, se você pesou (para os valores)"
              value={part.grams}
              max={9}
              num
              change={(grams) => set({ grams })}
            />
          )}
          <FoodLink name={part.name} foodId={part.foodId} set={(foodId) => set({ foodId })} search />
          <Text style={s.muted}>Escolha cru ou cozido conforme o estado em que você pesou.</Text>
          <Choice label={"Nos valores, " + part.name} list={counts} value={part.count} pick={(count) => set({ count })} />
          {isFat(part.name) && <Text style={s.muted}>Em fritura, conte só o óleo que ficou no alimento.</Text>}
          <Btn t="Tirar ingrediente" label={"Tirar " + part.name + " da receita"} danger go={remove} />
        </>
      )}
    </View>
  );
}

type Opened = Pick<Recipe, "id" | "rev">;
type Saved = { draft: RecipeDraft; opened?: Opened };
const DRAFT = "recipe-draft";

function Editor({
  start,
  first,
  changed,
  save,
  close,
}: {
  start: RecipeDraft;
  // What is already saved, to tell whether something changed.
  first: RecipeDraft;
  changed: (draft: RecipeDraft, dirty: boolean) => void;
  // Throws with what has to be corrected.
  save: (content: Content) => void;
  close: () => void;
}) {
  const [draft, set] = useState(start),
    [typed, type] = useState(""),
    [listening, listen] = useState<"" | "parts" | "method">(""),
    [error, fail] = useState("");
  useEffect(() => changed(draft, !!typed.trim() || JSON.stringify(draft) !== JSON.stringify(first)), [draft, typed]);
  const change = (patch: Partial<RecipeDraft> | ((x: RecipeDraft) => Partial<RecipeDraft>)) => {
    set((x) => ({ ...x, ...(typeof patch === "function" ? patch(x) : patch) }));
    fail("");
  };
  const more = typed.trim() ? partsFrom(typed) : [],
    plain = draft.parts.filter((x) => x.count === "yes" && isSaltOrWater(x.name)),
    parts = draft.parts.map(attempt),
    servings = /^\d+$/.test(draft.servings.trim()) ? Number(draft.servings) : 0,
    ready = Number(draft.ready.trim().replace(",", "."));
  return (
    <>
      <Field label="Nome da receita" value={draft.name} max={MAX_TITLE} change={(name) => change({ name })} />
      <View style={s.row}>
        <Field num label="Rende quantas porções?" value={draft.servings} max={2} change={(x) => change({ servings: x })} />
        <Field num label="Tempo em minutos (opcional)" value={draft.minutes} max={4} change={(minutes) => change({ minutes })} />
      </View>
      <View style={s.card}>
        <Text style={s.tag}>INGREDIENTES</Text>
        <Field
          label="Separe por vírgula ou por linha, por exemplo: 500 g de arroz, 2 ovos, 1 colher de sopa de azeite"
          value={typed}
          max={MAX_TYPED}
          change={(x) => {
            type(x);
            fail("");
          }}
        />
        <Dictate
          label="Ditar os ingredientes. Diga vírgula entre um e outro"
          add={(text) => type((old) => appended(old, text, MAX_TYPED))}
          live={(on) => listen(on ? "parts" : "")}
        />
        {!!more.length && (
          <View style={{ gap: 6 }}>
            <Text style={s.muted}>Confira antes de acrescentar:</Text>
            {more.map((x, i) => (
              <Text key={i} style={s.text}>
                • {x.name}
                {partText(x) ? " · " + partText(x) : ""}
              </Text>
            ))}
          </View>
        )}
        <Btn
          t={more.length > 1 ? "Acrescentar " + more.length + " ingredientes" : "Acrescentar"}
          off={!more.length || !!listening}
          go={() => {
            Keyboard.dismiss();
            change((x) => ({ parts: addParts(x.parts, more) }));
            type("");
          }}
        />
        {!!plain.length && (
          <Btn
            t={"Não contar nos valores: " + plain.map((x) => x.name).join(", ")}
            go={() => change((x) => ({ parts: x.parts.map((y) => (plain.some((z) => z.key === y.key) ? { ...y, count: "no" } : y)) }))}
          />
        )}
        {draft.parts.map((x) => (
          <PartRow
            key={x.key}
            part={x}
            set={(patch) => change((d) => ({ parts: d.parts.map((y) => (y.key === x.key ? { ...y, ...patch } : y)) }))}
            remove={() => change((d) => ({ parts: d.parts.filter((y) => y.key !== x.key) }))}
          />
        ))}
      </View>
      {!!parts.length && parts.every((x) => x) && servings > 0 && servings <= MAX_SERVINGS && (
        <Values recipe={{ servings, ingredients: parts as Part[], readyGrams: ready > 0 ? ready : null }} />
      )}
      <Field
        label="Modo de preparo (opcional)"
        value={draft.method}
        max={MAX_METHOD}
        change={(method) => change({ method })}
      />
      <Dictate
        label="Ditar o modo de preparo"
        add={(text) => change((x) => ({ method: appended(x.method, text, MAX_METHOD) }))}
        live={(on) => listen(on ? "method" : "")}
      />
      <Field
        num
        label="Peso da receita pronta em gramas, se você pesou (opcional). Serve para registrar por peso"
        value={draft.ready}
        max={9}
        change={(x) => change({ ready: x })}
      />
      {!!error && (
        <Text accessibilityLiveRegion="assertive" style={{ color: c.red, fontSize: 15 }}>
          {error}
        </Text>
      )}
      <Btn
        t="Salvar receita"
        on
        off={!!listening}
        go={() => {
          try {
            if (typed.trim()) throw Error("Toque em Acrescentar para incluir os ingredientes digitados, ou apague o texto.");
            save(recipeOf(draft));
          } catch (e) {
            fail(problem(e));
          }
        }}
      />
      <Btn t="Cancelar" label="Cancelar a edição da receita" go={close} />
    </>
  );
}

/** Ingredients to take to the shopping list. What is already at home comes unchecked. */
function ToShop({ parts, db, add, close }: { parts: Part[]; db: TrainingService; add: (chosen: Part[]) => void; close: () => void }) {
  const today = dayOf(new Date()),
    { items } = db.pantry.read(),
    note = homeNotes(items, today),
    [chosen, choose] = useState(() => {
      const has = usableAtHome(items, today);
      return parts.map((x) => x.count !== "no" && !has(x.name));
    });
  const count = chosen.filter(Boolean).length;
  return (
    <>
      <Text style={s.text}>Marque o que você quer pôr nas compras.</Text>
      <Text style={s.muted}>
        O que você anotou que tem em casa vem desmarcado. Comparei só os nomes: não sei se a quantidade basta. Unidades são
        arredondadas para cima, e colheres e xícaras vão sem quantidade.
      </Text>
      <View style={s.card}>
        {parts.map((x, i) => {
          const text = amountText(toShop(x));
          return (
            <Pressable
              key={i}
              accessibilityRole="checkbox"
              aria-checked={chosen[i]}
              accessibilityLabel={x.name + (text ? ", " + text : "")}
              onPress={() => choose(chosen.map((y, j) => (j === i ? !y : y)))}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 }}
            >
              <Text style={{ color: chosen[i] ? c.green : c.muted, fontSize: 24 }}>{chosen[i] ? "✓" : "○"}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.h}>{x.name}</Text>
                {!!text && <Text style={s.text}>{text}</Text>}
                {!!note(x.name) && <Text style={s.muted}>{note(x.name)}</Text>}
              </View>
            </Pressable>
          );
        })}
      </View>
      <Btn t={count > 1 ? "Pôr " + count + " nas compras" : "Pôr nas compras"} on off={!count} go={() => add(parts.filter((_, i) => chosen[i]))} />
      <Btn t="Voltar para a receita" go={close} />
    </>
  );
}

/** Recipes written by the person. The app does not bring, copy or judge any recipe. */
export function RecipesScreen({ db, back }: { db: TrainingService; back: () => void }) {
  const [openId, open] = useState<string | null>(null),
    [editing, edit] = useState<{ start: RecipeDraft; first: RecipeDraft; opened?: Opened } | null>(null),
    [dirty, touch] = useState(false),
    [target, aim] = useState(0),
    [shopping, shop] = useState(false),
    [eaten, eat] = useState("1"),
    [eatenIn, measureIn] = useState<"portions" | "grams">("portions"),
    [dish, register] = useState<Dish | null>(null),
    [query, search] = useState("");
  const book = db.recipes.read(),
    recipe = book.items.find((x) => x.id === openId),
    avoid = db.meals.read().avoid ?? [],
    kept = db.read<Saved>(DRAFT);
  const stop = () => {
    edit(null);
    touch(false);
    // Also forgets the copy kept in case the app is closed.
    db.write(DRAFT, null);
  };
  const list = useItemList<Recipe>({
    store: db.recipes,
    db,
    // Leaving the editor goes back to the recipes, not to the diary.
    back: editing ? () => {} : back,
    unsaved: dirty,
    clear: () => {
      if (editing) stop();
      else search("");
    },
    inner: () => {
      if (editing || (!shopping && !openId)) return false;
      if (shopping) shop(false);
      else open(null);
      list.quiet();
      list.top();
      return true;
    },
  });
  const { change } = list;
  // Removed on another device, or turned into a copy, while it was open here.
  const lost = !!openId && !recipe && !editing;
  useEffect(() => {
    if (!lost) return;
    open(null);
    shop(false);
  }, [lost]);
  const show = (x: Recipe) => {
    open(x.id);
    aim(x.servings);
    eat("1");
    measureIn("portions");
    list.quiet();
    list.top();
  };
  const start = (draft: RecipeDraft, first: RecipeDraft, opened?: Opened) => {
    touch(false);
    edit({ start: draft, first, opened });
    list.quiet();
    list.top();
  };
  const warned = (x: Content) => avoids({ name: textOf(x), portion: null }, avoid);
  const people = target || recipe?.servings || 1,
    parts = recipe ? scaled(recipe, people) : [],
    found = findRecipes(book.items, query);

  return (
    <View style={s.root}>
      <ListBar
        title={editing ? (editing.opened ? "Editar receita" : "Nova receita") : shopping ? "Pôr nas compras" : (recipe?.name ?? "Minhas receitas")}
        list={list}
      />
      <ScrollView ref={list.scroll} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        {!!book.notice && (
          <View style={[s.card, { borderColor: c.orange }]}>
            <Text style={s.text}>{book.notice}</Text>
            <Btn t="Entendi" go={() => db.recipes.understood()} />
          </View>
        )}
        {editing ? (
          <Editor
            key={editing.opened?.id ?? "new"}
            start={editing.start}
            first={editing.first}
            close={list.exit}
            changed={(draft, now) => {
              touch(now);
              list.leave(false);
              try {
                if (now) db.write(DRAFT, { draft, opened: editing.opened } satisfies Saved);
              } catch {
                // The screen still has the text. Saving reports a full device storage.
              }
            }}
            save={(content) => {
              const id = db.recipes.keep(content, editing.opened);
              stop();
              open(id);
              aim(content.servings);
              change(() => {}, "Receita salva.");
              list.top();
            }}
          />
        ) : shopping && recipe ? (
          <ToShop
            parts={parts}
            db={db}
            close={list.exit}
            add={(chosen) => {
              const rows = mergeRows(chosen.map(toShop), db.pantry.read().items).filter((x) => !x.id || x.added);
              const done = change(
                () => {
                  if (rows.length) db.pantry.buy(rows);
                },
                rows.length ? "Compras atualizadas: " + rows.map((x) => x.name).join(", ") + "." : "Tudo isso já está na lista de compras.",
              );
              if (done) shop(false);
              list.top();
            }}
          />
        ) : recipe ? (
          <>
            <Text style={s.muted}>
              Rende {portions(recipe.servings)}
              {recipe.minutes ? " · " + recipe.minutes + " min" : ""}
            </Text>
            <Refused text={book.queue.find((j) => j.id === recipe.id)?.refused} />
            {warned(recipe) && <Text style={warning}>Tem uma palavra que você pediu para evitar.</Text>}
            <View style={s.card}>
              <Text style={s.tag}>INGREDIENTES</Text>
              <View style={[s.row, { flexWrap: "nowrap" }]}>
                <Btn t="−" label="Menos uma porção" off={people <= 1} go={() => aim(people - 1)} />
                <Text accessibilityLiveRegion="polite" style={[s.h, { flex: 1, textAlign: "center" }]}>
                  Para {portions(people)}
                </Text>
                <Btn t="+" label="Mais uma porção" off={people >= MAX_SERVINGS} go={() => aim(people + 1)} />
              </View>
              {people !== recipe.servings && <Text style={s.muted}>Quantidades ajustadas só agora. A receita não muda. O tempo e a forma podem mudar.</Text>}
              {parts.map((x, i) => (
                <Text key={i} style={s.text}>
                  • {x.name}
                  {partText(x) ? " · " + partText(x) : ""}
                </Text>
              ))}
              {db.pantry.read().ready && (
                <Btn
                  t="Pôr nas compras"
                  go={() => {
                    shop(true);
                    list.quiet();
                    list.top();
                  }}
                />
              )}
            </View>
            {!!recipe.method && (
              <View style={s.card}>
                <Text style={s.tag}>MODO DE PREPARO</Text>
                <Text style={[s.text, { lineHeight: 23 }]}>{recipe.method}</Text>
              </View>
            )}
            <Values recipe={recipe} />
            <View style={s.card}>
              <Text style={s.tag}>REGISTRAR NO DIÁRIO</Text>
              {!!recipe.readyGrams && (
                <Choice
                  label="Registrar em"
                  list={[["portions", "Porções"], ["grams", "Gramas"]]}
                  value={eatenIn}
                  pick={(x) => {
                    measureIn(x);
                    eat(x === "portions" ? "1" : "");
                  }}
                />
              )}
              <Field
                num
                label={eatenIn === "grams" ? "Quantos gramas você comeu?" : "Quantas porções você comeu?"}
                value={eaten}
                max={6}
                change={eat}
              />
              <Btn
                t="Abrir rascunho"
                label={"Abrir rascunho no diário com " + recipe.name}
                on
                go={() => {
                  change(() => register(dishFor(recipe, eatenOf(eaten, eatenIn))), "");
                }}
              />
              <Text style={s.muted}>Você confere antes de salvar. Mudar a receita depois não altera o que já foi registrado.</Text>
            </View>
            <View style={s.row}>
              <Btn
                t="Editar"
                label={"Editar " + recipe.name}
                go={() => {
                  const draft = recipeDraft(recipe);
                  start(draft, draft, { id: recipe.id, rev: recipe.rev });
                }}
              />
              <Btn
                t="Excluir"
                label={"Excluir " + recipe.name}
                danger
                go={() => {
                  if (change(() => db.recipes.remove(recipe.id), recipe.name + " foi excluída.", [recipe])) open(null);
                  list.top();
                }}
              />
            </View>
            <Btn t="Ver todas as receitas" go={list.exit} />
          </>
        ) : (
          <>
            <OfflineNote list={list} />
            {kept && (
              <View style={[s.card, { borderColor: c.orange }]}>
                <Text style={s.text}>Há uma receita que você não terminou de salvar{kept.draft.name.trim() ? ": " + kept.draft.name.trim() : ""}.</Text>
                <View style={s.row}>
                  <Btn
                    t="Continuar"
                    label="Continuar a receita não salva"
                    on
                    go={() => {
                      const saved = book.items.find((x) => x.id === kept.opened?.id);
                      start(kept.draft, saved ? recipeDraft(saved) : blankRecipe, kept.opened);
                    }}
                  />
                  <Btn t="Descartar" label="Descartar a receita não salva" danger go={() => change(stop, "Rascunho descartado.")} />
                </View>
              </View>
            )}
            <Btn t="＋ Nova receita" on off={!!kept} go={() => start(blankRecipe, blankRecipe)} />
            {(book.items.length > 5 || !!query) && (
              <Field label="Procurar por nome ou ingrediente" value={query} max={60} change={search} />
            )}
            {found.map((x) => {
              const { calories } = valuesFor(x, 1 / x.servings);
              return (
                <Pressable
                  key={x.id}
                  accessibilityRole="button"
                  accessibilityLabel={"Abrir receita " + x.name}
                  onPress={() => show(x)}
                  style={({ pressed }) => [s.card, { gap: 4, opacity: pressed ? 0.72 : 1 }]}
                >
                  <Text style={s.h}>{x.name}</Text>
                  <Text style={s.muted}>
                    {portions(x.servings)}
                    {x.minutes ? " · " + x.minutes + " min" : ""}
                    {calories === null ? " · calorias não informadas" : " · cerca de " + number(calories) + " kcal por porção"}
                  </Text>
                  {warned(x) && <Text style={warning}>Tem uma palavra que você pediu para evitar.</Text>}
                  <Refused text={book.queue.find((j) => j.id === x.id)?.refused} />
                </Pressable>
              );
            })}
            {!book.items.length && <Text style={s.muted}>Você ainda não guardou receitas. Escreva uma que você costuma fazer.</Text>}
            {!!book.items.length && !found.length && <Text style={s.muted}>Nenhuma receita encontrada.</Text>}
            <View style={s.card}>
              <Text style={s.tag}>SOBRE AS RECEITAS</Text>
              <Text style={s.muted}>
                São só suas: ficam neste aparelho e na sua conta. O app não avalia se a receita é saudável, não diz quanto tempo
                ela dura e não protege contra alergia. Confira o rótulo de cada ingrediente.
              </Text>
            </View>
          </>
        )}
      </ScrollView>
      {dish && (
        <MealEditor
          recipe={dish}
          day={dayOf(new Date())}
          rows={db.meals.read().rows}
          favorites={[]}
          close={() => register(null)}
          save={(x, at, source, adjusted) => {
            // Errors stay inside the editor, with what was typed.
            db.meals.add(x, at, source, adjusted);
            register(null);
            change(() => {}, "Refeição salva no diário." + completeNote(db.meals.read().completeDays, [dayOf(at)]));
            list.top();
          }}
        />
      )}
    </View>
  );
}
