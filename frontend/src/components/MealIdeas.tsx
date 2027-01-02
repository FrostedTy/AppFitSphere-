import React, { useState } from "react";
import { Text, View } from "react-native";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { homeMatcher } from "../utils/home-match";
import { mealIdeas, withWords, type Ideas } from "../utils/meal-idea";
import { kinds, macroKeys, macros, type Favorite, type Macro, type Meal } from "../utils/meals";
import { atHome, type Item } from "../utils/pantry";
import { ideasFrom } from "../utils/recipes";
import { Btn, Field, s } from "./PlanEditor";

const number = (n: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(n);
const names = (keys: Macro[]) => keys.map((k) => macros[k].label.toLowerCase()).join(", ");
function reason(x: Exclude<Ideas, { status: "ok" | "home" }>) {
  if (x.status === "goals")
    return "Para comparar, defina uma meta de calorias, carboidratos ou gorduras em Minhas metas. O app não escolhe por você.";
  if (x.status === "low")
    return "Sua meta de calorias é baixa para a maioria dos adultos, por isso o app não compara suas refeições com ela. Isso não quer dizer que você não deva comer.";
  if (x.status === "reached")
    return "Você já chegou à sua meta de hoje: " + names(x.keys) + ". Não precisa compensar. Registre normalmente o que comer.";
  if (x.status === "incomplete")
    return "Não dá para saber quanto falta hoje, porque há refeição sem: " + names(x.keys) + ". Corrija a refeição para comparar.";
  if (x.status === "empty") return "Registre ou favorite refeições, ou guarde receitas. As ideias usam só o que é seu.";
  return "Nenhuma das suas refeições cabe no que falta das metas de hoje. Isso não quer dizer que você não deva comer.";
}

const itemNames = (items: Item[]) => items.map((x) => x.name).join(", ");
function Past({ items }: { items: Item[] }) {
  if (!items.length) return null;
  return (
    <Text style={{ color: c.orange, fontSize: 14, lineHeight: 20 }}>
      Não contei, porque a data que você informou já passou: {itemNames(items)}. Confira o rótulo antes de usar.
    </Text>
  );
}

/** Up to three meals of the person that fit today. Choosing one only opens the draft. */
export function MealIdeas({
  db,
  today,
  change,
  use,
  editGoals,
  pantry,
}: {
  db: TrainingService;
  today: string;
  change: (action: () => void, done: string) => boolean;
  use: (dish: Favorite | Meal, recipe: boolean) => void;
  editGoals: () => void;
  pantry: () => void;
}) {
  const [open, show] = useState(false),
    [withHome, useHome] = useState(false),
    [words, editWords] = useState(false),
    [typed, type] = useState(""),
    [error, fail] = useState("");
  const book = db.meals.read();
  // Absent while the server does not know this feature.
  if (!book.avoid) return null;
  if (!open) return <Btn t="O que cabe agora?" label="O que cabe agora? Ver ideias com as minhas refeições" go={() => show(true)} />;
  const home = db.pantry.read(),
    using = withHome && !!home.ready;
  const avoid = book.avoid,
    result = mealIdeas(
      { ...book, recipes: ideasFrom(db.recipes.read().items) },
      db.meals.onDay(today),
      new Date().getHours(),
      using ? homeMatcher(home.items, today) : undefined,
    );
  const add = () => {
    fail("");
    let next: string[];
    try {
      next = withWords(avoid, typed);
    } catch (e) {
      return fail((e as Error).message);
    }
    if (change(() => db.meals.setAvoid(next), "Palavras a evitar salvas.")) type("");
  };
  return (
    <View style={s.card}>
      <Text style={s.tag}>O QUE CABE AGORA</Text>
      {/* Absent while the server does not know the list. */}
      {home.ready && (
        <Btn
          t={using ? "✓ Com o que tenho em casa" : "Com o que tenho em casa"}
          label={using ? "Com o que tenho em casa, ligado. Tocar desliga" : "Com o que tenho em casa. Tocar liga"}
          on={using}
          go={() => useHome(!using)}
        />
      )}
      {result.status === "home" ? (
        <>
          <Text style={s.text}>
            {atHome(home.items).length
              ? "Há refeições suas que cabem nas metas, mas não achei nelas nomes da sua lista. Desligue a opção acima para ver todas."
              : "Sua lista está vazia. Guarde o que você tem em casa ou desligue a opção acima."}
          </Text>
          <Past items={result.past} />
          <Btn t="Abrir minha lista" label="Abrir a lista do que tenho em casa" go={pantry} />
        </>
      ) : result.status !== "ok" ? (
        <>
          <Text style={s.text}>{reason(result)}</Text>
          {result.status === "low" && (
            <Btn t="Rever minhas metas" label="Rever minhas metas. Abre o editor mais abaixo" go={editGoals} />
          )}
        </>
      ) : (
        <>
          <Text style={s.muted}>Refeições suas que cabem no que falta das metas de hoje. Os valores são os que você registrou, e os das receitas são estimados pela tabela.</Text>
          {using && (
            <Text style={s.muted}>
              Comparei só os nomes com a sua lista. Não sei a quantidade nem se dá para preparar.
            </Text>
          )}
          {result.ideas.map(({ dish, favorite, recipe, fits, unchecked, proteinOver, home: match }) => (
            <View key={dish.id} style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingTop: 12 }}>
              <Text style={s.h}>{dish.name}</Text>
              <Text style={s.muted}>
                {[dish.portion, dish.kind && kinds[dish.kind], favorite && "Favorita", recipe && "Sua receita"].filter(Boolean).join(" · ") || "Registrada antes"}
              </Text>
              <Text style={s.text}>
                {macroKeys
                  .filter((k) => dish[k] !== null)
                  .map((k) => macros[k].label + " " + number(dish[k]!) + " " + macros[k].unit)
                  .join(" · ")}
              </Text>
              {match && (
                <>
                  <Text style={s.text}>
                    Na sua lista: {itemNames(match.found)}.
                    {match.missing.length ? " Não achei: " + match.missing.join(", ") + "." : ""}
                  </Text>
                  <Past items={match.past} />
                  {!!match.past.length && (
                    <Btn t="Ver na lista" label={"Ver na lista: " + itemNames(match.past)} go={pantry} />
                  )}
                </>
              )}
              <Text style={s.muted}>
                Por que cabe:{" "}
                {fits
                  .map((x) => macros[x.key].label.toLowerCase() + ", " + number(x.value) + " de " + number(x.left) + " " + macros[x.key].unit + " que faltam")
                  .join("; ")}
                .
              </Text>
              {!!unchecked.length && (
                <Text style={{ color: c.orange, fontSize: 14, lineHeight: 20 }}>
                  Não deu para conferir: {names(unchecked)}.
                </Text>
              )}
              {proteinOver !== null && <Text style={s.muted}>Passa {number(proteinOver)} g da sua meta de proteína.</Text>}
              <Btn t="Abrir rascunho" label={"Abrir rascunho com " + dish.name} go={() => use(dish, recipe)} />
            </View>
          ))}
        </>
      )}
      {result.avoided > 0 && (
        <Text style={s.muted}>
          {result.avoided === 1
            ? "1 refeição ficou de fora pelas palavras a evitar."
            : result.avoided + " refeições ficaram de fora pelas palavras a evitar."}
        </Text>
      )}
      <Text style={{ color: c.orange, fontSize: 14, lineHeight: 20 }}>
        Não protege contra alergia. O app lê só o texto registrado e não conhece todos os ingredientes.
      </Text>
      {words ? (
        <View style={{ gap: 10 }}>
          <Text style={s.h}>Palavras a evitar</Text>
          <Text style={s.muted}>
            Refeições com estas palavras não aparecem nas ideias. Não precisa dizer o motivo. Elas ficam na sua conta.
          </Text>
          {!!avoid.length && (
            <View style={s.row}>
              {avoid.map((x) => (
                <Btn
                  key={x}
                  t={x + " ✕"}
                  label={"Remover palavra: " + x}
                  go={() => change(() => db.meals.setAvoid(avoid.filter((y) => y !== x)), "Palavra removida.")}
                />
              ))}
            </View>
          )}
          <Field
            label="Palavra, por exemplo: camarão"
            value={typed}
            max={120}
            change={(x) => {
              type(x);
              fail("");
            }}
          />
          {!!error && (
            <Text accessibilityLiveRegion="assertive" style={{ color: c.red, fontSize: 14 }}>
              {error}
            </Text>
          )}
          <Btn t="Adicionar palavra" go={add} />
        </View>
      ) : (
        <Btn t={avoid.length ? "Palavras a evitar (" + avoid.length + ")" : "Palavras a evitar"} go={() => editWords(true)} />
      )}
      <Btn
        t="Fechar"
        label="Fechar as ideias de refeição"
        go={() => {
          show(false);
          editWords(false);
          type("");
          fail("");
        }}
      />
    </View>
  );
}
