import React, { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { Pressable, Text, View } from "react-native";
import { colors as c } from "../theme";
import { credit, gramsOf, mealOf, searchFoods, valuesOf, type Food, type Item } from "../utils/foods";
import type { Lookup } from "../utils/barcode";
import { isAi, type Estimate } from "../utils/estimate";
import { macroKeys, macros, type Dish, type Macro } from "../utils/meals";
import { BarcodeCard } from "./BarcodeCard";
import { Btn, Field, s } from "./PlanEditor";

const number = (n: number) => String(n).replace(".", ",");
const summary = (x: Record<Macro, number | null>) =>
  macroKeys.map((k) => macros[k].label + " " + (x[k] === null ? "não informado" : number(x[k]) + " " + macros[k].unit)).join(" · ");
const LIMIT = 20;

/** Search in the table stored in the app, which works without a connection, and products by barcode. */
export function FoodPicker({
  items,
  setItems,
  lookup,
  estimate,
  use,
  close,
}: {
  items: Item[];
  setItems: Dispatch<SetStateAction<Item[]>>;
  lookup?: (code: string) => Promise<Lookup>;
  // The latest answer from the AI, when there is one.
  estimate?: Estimate | null;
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
    // A product may arrive after another change, so the current list is used.
    setItems((now) => [...now, { key: Math.max(0, ...now.map((x) => x.key)) + 1, food, grams: "" }]);
    search("");
    fail("");
  };
  return (
    <>
      {items.some((x) => isAi(x.food)) && (
        <View style={s.card}>
          <Text style={s.tag}>RASCUNHO, AINDA NÃO SALVO</Text>
          <Text style={s.text}>
            Confira cada alimento e a quantidade. A IA pode errar, esquecer ou incluir algo que não estava no prato.
          </Text>
          {!!estimate?.simulated && (
            <Text style={{ color: c.orange, fontSize: 14, lineHeight: 20 }}>
              Modo simulado: valores fixos de teste, sem análise real.
            </Text>
          )}
          {!!estimate && (
            <Text style={s.muted}>
              {estimate.left === 0
                ? "Esta foi a última estimativa de hoje."
                : estimate.left === 1
                  ? "Resta 1 estimativa hoje."
                  : "Restam " + estimate.left + " estimativas hoje."}
            </Text>
          )}
        </View>
      )}
      {!!items.length && (
        <View style={{ gap: 10 }}>
          {items.map((x) => (
            <View key={x.key} style={s.card}>
              <Text style={s.h}>{x.food.name}</Text>
              <View style={[s.row, { alignItems: "flex-end" }]}>
                <Field
                  num
                  label={"Quantidade (" + (x.food.unit ?? "g") + ")"}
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
              {!!x.food.serving && (
                <Btn
                  t={"Usar a porção da embalagem: " + number(x.food.serving) + " " + (x.food.unit ?? "g")}
                  go={() => {
                    setItems(items.map((y) => (y.key === x.key ? { ...y, grams: number(x.food.serving!) } : y)));
                    fail("");
                  }}
                />
              )}
              <Text style={s.muted}>{summaryFor(x)}</Text>
              {isAi(x.food) && (
                <Swap
                  food={x.food}
                  choose={(food) => {
                    setItems(items.map((y) => (y.key === x.key ? { ...y, food } : y)));
                    fail("");
                  }}
                />
              )}
              {x.food.source === "OPEN_FOOD_FACTS" && (
                <Text style={{ color: c.orange, fontSize: 14, lineHeight: 20 }}>
                  Compare com a embalagem antes de salvar. Os dados são digitados por voluntários e podem ter erros.
                </Text>
              )}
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
              Falta {gaps.join(", ")} em algum destes alimentos. O total fica como não informado, e você pode completar
              na próxima tela, se souber.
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
      {!!lookup && <BarcodeCard lookup={lookup} found={add} />}
      <Btn t="Voltar para a refeição" go={close} />
      <Text style={s.muted}>
        Na tabela, os valores são da parte que se come, sem casca nem osso, e os líquidos também são em gramas. São
        médias: marca e preparo mudam o resultado.
      </Text>
      <Text style={s.muted}>{credit}</Text>
    </>
  );
}
/** Foods from the table with a similar name. The person decides, because a similar name may be another food. */
function Swap({ food, choose }: { food: Food; choose: (food: Food) => void }) {
  const [open, show] = useState(false);
  const { rows } = useMemo(() => searchFoods(food.name, 3), [food.name]);
  if (!rows.length) return null;
  return (
    <View style={{ gap: 8 }}>
      <Btn
        t={open ? "Manter a estimativa" : "Trocar por um alimento da tabela"}
        label={(open ? "Manter a estimativa de " : "Trocar por um alimento da tabela: ") + food.name}
        go={() => show(!open)}
      />
      {open &&
        rows.map((x) => (
          <Btn
            key={x.id}
            t={x.name + (x.calories === null ? "" : " · " + number(x.calories) + " kcal em 100 g")}
            go={() => choose(x)}
          />
        ))}
    </View>
  );
}
function summaryFor({ food, grams }: Item) {
  try {
    return summary(valuesOf([{ food, grams: gramsOf(grams) }]));
  } catch {
    return "Em 100 " + (food.unit ?? "g") + ": " + summary(food);
  }
}
