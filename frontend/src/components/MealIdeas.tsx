import React, { useState } from "react";
import { Text, View } from "react-native";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { mealIdeas, withWords, type Ideas } from "../utils/meal-idea";
import { kinds, macroKeys, macros, type Favorite, type Macro, type Meal } from "../utils/meals";
import { Btn, Field, s } from "./PlanEditor";

const number = (n: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 2 }).format(n);
const names = (keys: Macro[]) => keys.map((k) => macros[k].label.toLowerCase()).join(", ");
function reason(x: Exclude<Ideas, { status: "ok" }>) {
  if (x.status === "goals")
    return "Para comparar, defina uma meta de calorias, carboidratos ou gorduras em Minhas metas. O app não escolhe por você.";
  if (x.status === "low")
    return "Sua meta de calorias é baixa para a maioria dos adultos, por isso o app não compara suas refeições com ela. Isso não quer dizer que você não deva comer.";
  if (x.status === "reached")
    return "Você já chegou à sua meta de hoje: " + names(x.keys) + ". Não precisa compensar. Registre normalmente o que comer.";
  if (x.status === "incomplete")
    return "Não dá para saber quanto falta hoje, porque há refeição sem: " + names(x.keys) + ". Corrija a refeição para comparar.";
  if (x.status === "empty") return "Registre ou favorite refeições. As ideias usam só o que você já registrou.";
  return "Nenhuma das suas refeições cabe no que falta das metas de hoje. Isso não quer dizer que você não deva comer.";
}

/** Up to three meals of the person that fit today. Choosing one only opens the draft. */
export function MealIdeas({
  db,
  today,
  change,
  use,
  editGoals,
}: {
  db: TrainingService;
  today: string;
  change: (action: () => void, done: string) => boolean;
  use: (dish: Favorite | Meal) => void;
  editGoals: () => void;
}) {
  const [open, show] = useState(false),
    [words, editWords] = useState(false),
    [typed, type] = useState(""),
    [error, fail] = useState("");
  const book = db.meals.read();
  // Absent while the server does not know this feature.
  if (!book.avoid) return null;
  if (!open) return <Btn t="O que cabe agora?" label="O que cabe agora? Ver ideias com as minhas refeições" go={() => show(true)} />;
  const avoid = book.avoid,
    result = mealIdeas(book, db.meals.onDay(today), new Date().getHours());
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
      {result.status !== "ok" ? (
        <>
          <Text style={s.text}>{reason(result)}</Text>
          {result.status === "low" && (
            <Btn t="Rever minhas metas" label="Rever minhas metas. Abre o editor mais abaixo" go={editGoals} />
          )}
        </>
      ) : (
        <>
          <Text style={s.muted}>Refeições suas que cabem no que falta das metas de hoje. Os valores são os que você registrou.</Text>
          {result.ideas.map(({ dish, favorite, fits, unchecked, proteinOver }) => (
            <View key={dish.id} style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingTop: 12 }}>
              <Text style={s.h}>{dish.name}</Text>
              <Text style={s.muted}>
                {[dish.portion, dish.kind && kinds[dish.kind], favorite && "Favorita"].filter(Boolean).join(" · ") || "Registrada antes"}
              </Text>
              <Text style={s.text}>
                {macroKeys
                  .filter((k) => dish[k] !== null)
                  .map((k) => macros[k].label + " " + number(dish[k]!) + " " + macros[k].unit)
                  .join(" · ")}
              </Text>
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
              <Btn t="Abrir rascunho" label={"Abrir rascunho com " + dish.name} go={() => use(dish)} />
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
