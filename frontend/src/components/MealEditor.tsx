import React, { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { colors as c } from "../theme";
import { localTime } from "../utils/body";
import type { Lookup } from "../utils/barcode";
import { appended } from "../utils/dictation";
import { isAi, untouched, withEstimate, type Estimate } from "../utils/estimate";
import { adjustedFrom, originOf, sourceOf, type Food, type Item } from "../utils/foods";
import {
  dishOf,
  draftOf,
  isEstimate,
  kinds,
  macroKeys,
  macros,
  mismatch,
  momentOf,
  recents,
  type Dish,
  type Draft,
  type Favorite,
  type Kind,
  type Macro,
  type Meal,
  type Source,
} from "../utils/meals";
import { Dictate } from "./Dictate";
import { FoodPicker } from "./FoodPicker";
import { MealAnalysis, type EstimateRequest } from "./MealAnalysis";
import { Btn, Field, s } from "./PlanEditor";

export function MealEditor({
  meal,
  copy,
  food,
  recipe,
  title,
  day,
  rows,
  favorites,
  lookup,
  ai,
  close,
  save,
}: {
  // An existing meal to correct, or one to repeat as a new record.
  meal?: Meal;
  copy?: Meal | Favorite;
  // A food from the table to start with. The person still types the amount.
  food?: Food;
  // A portion of a recipe, already added up from the table.
  recipe?: Dish;
  // Says what is being registered when it does not come from the diary.
  title?: string;
  day: string;
  rows: Meal[];
  favorites: Favorite[];
  // Absent when the server cannot look products up.
  lookup?: (code: string) => Promise<Lookup>;
  // Absent when the server has no AI.
  ai?: { owner: string; token: string };
  close: () => void;
  save: (dish: Dish, consumedAt: string, source?: Source, adjusted?: boolean) => void;
}) {
  const [first] = useState<Draft>(() =>
    draftOf(meal ?? copy ?? recipe ?? {}, meal ? localTime(new Date(meal.consumedAt)) : day + " " + localTime().slice(11)),
  );
  const [draft, set] = useState(first);
  const [error, fail] = useState("");
  const [leaving, leave] = useState(false);
  const [listening, listen] = useState(false);
  const [step, go] = useState<"meal" | "foods" | "ai">(food ? "foods" : "meal"),
    [start] = useState<Item[]>(food ? [{ key: 1, food, grams: "" }] : []),
    [items, setItems] = useState(start),
    // What the search filled in last. Used to tell the origin and not to replace a name typed by hand.
    [given, give] = useState<(Omit<Dish, "kind"> & { source: Source }) | null>(() => recipe ? { ...recipe, source: "TACO" } : null);
  const [request, ask] = useState<EstimateRequest>({ description: "", photo: null }),
    [estimate, receive] = useState<Estimate | null>(null),
    // What the AI answered, to tell whether the person changed it. undefined: this record has no estimate.
    [base, compare] = useState<Record<Macro, number | null> | null>();
  const change = (patch: Partial<Draft> | ((x: Draft) => Partial<Draft>)) => {
    set((x) => ({ ...x, ...(typeof patch === "function" ? patch(x) : patch) }));
    fail("");
    leave(false);
  };
  const fill = (x: Favorite | Meal) => {
    const { date, time, ...rest } = draftOf(x, day + " 00:00");
    change(rest);
    // The values now come from another record.
    give(null);
    compare(undefined);
  };
  const describe = () => {
    // What was typed or dictated already describes the meal. A name filled in by the search does not.
    if (!request.description.trim() && draft.name !== given?.name) ask((x) => ({ ...x, description: draft.name }));
    go("ai");
  };
  const review = (answer: Estimate) => {
    const next = withEstimate(items, answer, !!request.photo);
    setItems(next);
    receive(answer);
    compare(untouched(next));
    go("foods");
  };
  const use = (x: Omit<Dish, "kind">) => {
    const { name, portion, calories, proteinGrams, carbohydratesGrams, fatGrams } = draftOf(x, day + " 00:00");
    const typed = draft.name.trim() && draft.name !== given?.name;
    change({ name: typed ? draft.name : name, portion, calories, proteinGrams, carbohydratesGrams, fatGrams });
    give({ ...x, source: originOf(items) });
    go("meal");
  };
  const back = () => {
    if (step !== "meal") return go("meal");
    const pending = (!!items.length && items !== start && !given) || !!request.photo || (!!request.description.trim() && request.description !== first.name);
    if (!leaving && (pending || JSON.stringify(draft) !== JSON.stringify(first))) leave(true);
    else close();
  };
  let expected: number | null = null;
  try {
    const dish = dishOf(draft);
    // The table measures the energy of each food. Comparing it with a rule of thumb would only confuse.
    // Package data is typed by volunteers, so there the comparison helps.
    if (!["TACO", "MIXED"].includes(sourceOf(dish, given, meal, rows) ?? "")) expected = mismatch(dish);
  } catch {
    // Still typing. The message appears only when saving.
  }
  function confirm() {
    try {
      const dish = dishOf(draft);
      // The fields show minutes. Keep the original instant when it was not touched.
      const same = meal && draft.date === first.date && draft.time === first.time;
      const source = sourceOf(dish, given, meal, rows);
      const adjusted = !!source && isEstimate(source) && adjustedFrom(dish, base, rows);
      save(dish, same ? meal.consumedAt : momentOf(draft), source, adjusted);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Não foi possível salvar neste aparelho. Confira o espaço disponível.");
    }
  }
  const recent = recents(rows);
  const list = (title: string, items: (Favorite | Meal)[]) =>
    !!items.length && (
      <View style={{ gap: 8 }}>
        <Text style={s.muted}>{title}</Text>
        <ScrollView horizontal keyboardShouldPersistTaps="handled" showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {items.map((x) => (
              <Btn
                key={x.id}
                t={short(x.name ?? "")}
                label={"Preencher com " + x.name + (x.portion ? ", " + x.portion : "")}
                go={() => fill(x)}
              />
            ))}
          </View>
        </ScrollView>
      </View>
    );
  return (
    <Modal visible onRequestClose={back} animationType="slide">
      <SafeAreaProvider>
        <SafeAreaView style={s.root}>
          <KeyboardAvoidingView style={s.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <View style={s.bar}>
              <Text accessibilityRole="header" style={s.h}>
                {step === "ai"
                  ? "Estimar com IA"
                  : step === "foods"
                    ? items.some((x) => isAi(x.food))
                      ? "Revisar estimativa"
                      : "Buscar alimento"
                    : title ? title : meal ? "Corrigir refeição" : copy ? "Repetir refeição" : recipe ? "Registrar receita" : "Registrar refeição"}
              </Text>
            </View>
            <ScrollView
              key={step}
              contentContainerStyle={s.body}
              keyboardShouldPersistTaps="handled"
            >
              {step === "foods" ? (
                <FoodPicker
                  items={items}
                  setItems={setItems}
                  lookup={lookup}
                  estimate={estimate}
                  use={use}
                  close={() => go("meal")}
                />
              ) : step === "ai" && ai ? (
                <MealAnalysis
                  {...ai}
                  request={request}
                  change={(patch) => ask((x) => ({ ...x, ...(typeof patch === "function" ? patch(x) : patch) }))}
                  done={review}
                  close={() => go("meal")}
                />
              ) : (
                <>
                  <Btn t={lookup ? "Buscar alimento ou código de barras" : "Buscar alimento na tabela"} go={() => go("foods")} />
                  {!!ai && <Btn t="Estimar com IA" go={describe} />}
                  {!meal && !copy && !recipe && list("Favoritas", favorites)}
                  {!meal && !copy && !recipe && list("Registradas antes", recent)}
                  <Field label="O que você comeu" value={draft.name} max={2000} change={(name) => change({ name })} />
                  <Dictate live={listen} add={(text) => change((x) => ({ name: appended(x.name, text, 2000) }))} />
                  <Text style={s.muted}>Refeição do dia (opcional)</Text>
                  <View style={s.row}>
                    {(Object.keys(kinds) as Kind[]).map((k) => (
                      <Btn
                        key={k}
                        t={kinds[k]}
                        on={draft.kind === k}
                        go={() => change({ kind: draft.kind === k ? null : k })}
                      />
                    ))}
                  </View>
                  <Field
                    label="Porção (opcional), por exemplo: 200 g ou 1 prato"
                    value={draft.portion}
                    max={100}
                    change={(portion) => change({ portion })}
                  />
                  <View style={s.row}>
                    <View style={s.grow}>
                      <Field label="Data" value={draft.date} max={10} change={(date) => change({ date })} />
                    </View>
                    <View style={s.grow}>
                      <Field label="Horário" value={draft.time} max={5} change={(time) => change({ time })} />
                    </View>
                  </View>
                  <View style={s.card}>
                    <Text style={s.tag}>VALORES, SE VOCÊ SOUBER</Text>
                    <Text style={s.muted}>
                      Do total que você comeu, não por 100 g. Em branco fica como não informado, nunca como zero.
                    </Text>
                    <View style={s.row}>
                      {macroKeys.map((k) => (
                        <Field
                          key={k}
                          num
                          label={macros[k].label + " (" + macros[k].unit + ")"}
                          value={draft[k]}
                          max={8}
                          change={(x) => change({ [k]: x.replace(/[^\d.,]/g, "") })}
                        />
                      ))}
                    </View>
                    {expected !== null && (
                      <Text style={{ color: c.orange, fontSize: 14, lineHeight: 20 }}>
                        Confira os valores: os macronutrientes somam cerca de {expected} kcal, diferente das
                        calorias informadas. Você pode salvar assim mesmo.
                      </Text>
                    )}
                  </View>
                  {!!error && (
                    <Text accessibilityLiveRegion="assertive" style={{ color: c.red, fontSize: 15 }}>
                      {error}
                    </Text>
                  )}
                  <Btn t={meal ? "Salvar correção" : "Salvar no diário"} on off={listening} go={confirm} />
                  {leaving && <Text style={s.text}>Sair sem salvar? O que você digitou será perdido.</Text>}
                  <Btn t={leaving ? "Sair sem salvar" : "Voltar"} danger={leaving} go={back} />
                </>
              )}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
const short = (name: string) => (name.length > 28 ? name.slice(0, 27).trimEnd() + "…" : name);
