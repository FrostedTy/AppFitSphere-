import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { colors as c } from "../theme";
import { credit, gramsOf, mealOf, searchFoods, valuesOf, type Food, type Item } from "../utils/foods";
import { macroKeys, macros, type Dish, type Macro } from "../utils/meals";
import { Btn, Field, s } from "./PlanEditor";

const number = (n: number) => String(n).replace(".", ",");
const summary = (x: Record<Macro, number | null>) =>
  macroKeys.map((k) => macros[k].label + " " + (x[k] === null ? "não informado" : number(x[k]) + " " + macros[k].unit)).join(" · ");
const LIMIT = 20;

/** Search in the table stored in the app. It works without a connection. */
export function FoodPicker({
  items,
  setItems,
  use,
  close,
}: {
  items: Item[];
  setItems: (items: Item[]) => void;
  use: (dish: Omit<Dish, "kind">) => void;
  close: () => void;
}) {
  const [query, search] = useState(""),
    [error, fail] = useState("");
  const { rows, total, exact } = useMemo(() => searchFoods(query), [query]);
  const known = items.flatMap((x) => {
    try {
      return [{ food: x.food, grams: gramsOf(x.grams) }];
    } catch {
      return [];
    }
  });
  const ready = !!items.length && known.length === items.length,
    sum = valuesOf(known),
    gaps = macroKeys.filter((k) => known.some((x) => x.food[k] === null)).map((k) => macros[k].label.toLowerCase());
  const add = (food: Food) => {
    if (items.length >= LIMIT) return fail("Limite de " + LIMIT + " alimentos por refeição.");
    setItems([...items, { key: Math.max(0, ...items.map((x) => x.key)) + 1, food, grams: "" }]);
    search("");
    fail("");
  };
  return (
    <>
      {!!items.length && (
        <View style={{ gap: 10 }}>
          {items.map((x) => (
            <View key={x.key} style={s.card}>
              <Text style={s.h}>{x.food.name}</Text>
              <View style={[s.row, { alignItems: "flex-end" }]}>
                <Field
                  num
                  label="Quantidade (g)"
                  value={x.grams}
                  max={6}
                  change={(raw) => {
                    setItems(items.map((y) => (y.key === x.key ? { ...y, grams: raw.replace(/[^\d.,]/g, "") } : y)));
                    fail("");
                  }}
                />
                <Btn
                  t="Retirar"
                  label={"Retirar " + x.food.name}
                  danger
                  go={() => setItems(items.filter((y) => y.key !== x.key))}
                />
              </View>
              <Text style={s.muted}>{summaryFor(x)}</Text>
            </View>
          ))}
          {ready && items.length > 1 && (
            <View style={s.card}>
              <Text style={s.tag}>TOTAL DESTA REFEIÇÃO</Text>
              <Text style={s.text}>{summary(sum)}</Text>
            </View>
          )}
          {!!gaps.length && (
            <Text style={{ color: c.orange, fontSize: 14, lineHeight: 20 }}>
              A tabela não informa {gaps.join(", ")} de algum destes alimentos. O total fica como não informado, e você
              pode completar com o valor da embalagem.
            </Text>
          )}
          {!!error && (
            <Text accessibilityLiveRegion="assertive" style={{ color: c.red, fontSize: 15 }}>
              {error}
            </Text>
          )}
          <Btn
            t="Usar na refeição"
            on
            go={() => {
              try {
                use(mealOf(items));
              } catch (e) {
                fail((e as Error).message);
              }
            }}
          />
        </View>
      )}
      <Field
        label={items.length ? "Buscar outro alimento" : "Buscar alimento, por exemplo: feijão preto"}
        value={query}
        max={60}
        change={search}
      />
      {!!query.trim() && !rows.length && (
        <Text style={s.muted}>
          {query.trim().length < 2
            ? "Digite pelo menos 2 letras."
            : "Nenhum alimento encontrado. Tente outro nome ou volte e digite os valores."}
        </Text>
      )}
      {!!rows.length && !exact && (
        <Text style={{ color: c.orange, fontSize: 14 }}>
          Nenhum alimento tem todas essas palavras. Veja os mais parecidos:
        </Text>
      )}
      {rows.map((x) => (
        <Pressable
          key={x.id}
          accessibilityRole="button"
          accessibilityLabel={"Escolher " + x.name}
          onPress={() => add(x)}
          style={({ pressed }) => [s.card, { gap: 4, opacity: pressed ? 0.72 : 1 }]}
        >
          <Text style={s.text}>{x.name}</Text>
          <Text style={s.muted}>
            {x.calories === null ? "Calorias não informadas na tabela" : number(x.calories) + " kcal em 100 g"}
          </Text>
        </Pressable>
      ))}
      {total > rows.length && (
        <Text style={s.muted}>
          Mostrando {rows.length} de {total}. Escreva mais uma palavra para reduzir a lista.
        </Text>
      )}
      <Btn t="Voltar para a refeição" go={close} />
      <Text style={s.muted}>
        Valores por 100 g da parte que se come, sem casca nem osso. Líquidos também são em gramas. São médias: marca e
        preparo mudam o resultado.
      </Text>
      <Text style={s.muted}>{credit}</Text>
    </>
  );
}
function summaryFor({ food, grams }: Item) {
  try {
    return summary(valuesOf([{ food, grams: gramsOf(grams) }]));
  } catch {
    return "Em 100 g: " + summary(food);
  }
}
