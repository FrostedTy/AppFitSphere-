import React, { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { colors as c } from "../theme";
import { localTime } from "../utils/body";
import type { Lookup } from "../utils/barcode";
import { originOf, sourceOf, type Item } from "../utils/foods";
import {
  dishOf,
  draftOf,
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
  type Meal,
  type Source,
} from "../utils/meals";
import { FoodPicker } from "./FoodPicker";
import { Btn, Field, s } from "./PlanEditor";

export function MealEditor({
  meal,
  copy,
  day,
  rows,
  favorites,
  lookup,
  close,
  save,
}: {
  // An existing meal to correct, or one to repeat as a new record.
  meal?: Meal;
  copy?: Meal;
  day: string;
  rows: Meal[];
  favorites: Favorite[];
  // Absent when the server cannot look products up.
  lookup?: (code: string) => Promise<Lookup>;
  close: () => void;
  save: (dish: Dish, consumedAt: string, source?: Source) => void;
}) {
  const [first] = useState<Draft>(() =>
    draftOf(meal ?? copy ?? {}, meal ? localTime(new Date(meal.consumedAt)) : day + " " + localTime().slice(11)),
  );
  const [draft, set] = useState(first);
  const [error, fail] = useState("");
  const [leaving, leave] = useState(false);
  const [picking, pick] = useState(false),
    [items, setItems] = useState<Item[]>([]),
    // What the search filled in last. Used to tell the origin and not to replace a name typed by hand.
    [given, give] = useState<(Omit<Dish, "kind"> & { source: Source }) | null>(null);
  const change = (patch: Partial<Draft>) => {
    set((x) => ({ ...x, ...patch }));
    fail("");
    leave(false);
  };
  const fill = (x: Favorite | Meal) => {
    const { date, time, ...rest } = draftOf(x, day + " 00:00");
    change(rest);
  };
  const use = (x: Omit<Dish, "kind">) => {
    const { name, portion, calories, proteinGrams, carbohydratesGrams, fatGrams } = draftOf(x, day + " 00:00");
    const typed = draft.name.trim() && draft.name !== given?.name;
    change({ name: typed ? draft.name : name, portion, calories, proteinGrams, carbohydratesGrams, fatGrams });
    give({ ...x, source: originOf(items) });
    pick(false);
  };
  const back = () => {
    if (picking) return pick(false);
    if (!leaving && JSON.stringify(draft) !== JSON.stringify(first)) leave(true);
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
      save(dish, same ? meal.consumedAt : momentOf(draft), sourceOf(dish, given, meal, rows));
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
                {picking ? "Buscar alimento" : meal ? "Corrigir refeição" : copy ? "Repetir refeição" : "Registrar refeição"}
              </Text>
            </View>
            <ScrollView
              key={picking ? "foods" : "meal"}
              contentContainerStyle={s.body}
              keyboardShouldPersistTaps="handled"
            >
              {picking ? (
                <FoodPicker items={items} setItems={setItems} lookup={lookup} use={use} close={() => pick(false)} />
              ) : (
                <>
                  <Btn t={lookup ? "Buscar alimento ou código de barras" : "Buscar alimento na tabela"} go={() => pick(true)} />
                  {!meal && !copy && list("Favoritas", favorites)}
                  {!meal && !copy && list("Registradas antes", recent)}
                  <Field label="O que você comeu" value={draft.name} max={2000} change={(name) => change({ name })} />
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
                  <Btn t={meal ? "Salvar correção" : "Salvar no diário"} on go={confirm} />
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
