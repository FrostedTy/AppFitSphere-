import React, { useState } from "react";
import { Text, View } from "react-native";
import type { TrainingService } from "../services/training";
import { colors as c } from "../theme";
import { localTime } from "../utils/body";
import { momentOf, showDay, volumeOf, type Water } from "../utils/meals";
import { Btn, Field, s } from "./PlanEditor";

const ml = (n: number) => new Intl.NumberFormat("pt-BR").format(n) + " ml";
// Sizes of the person's own cup and bottle. They stay on this device and are not a recommendation.
type Sizes = { cup: number; bottle: number };
type Form = { water?: Water; volume: string; time: string };

export function WaterCard({
  db,
  day,
  today,
  change,
}: {
  db: TrainingService;
  day: string;
  today: string;
  // Runs a local change and reports the result. Returns false when it was refused.
  change: (action: () => void, done: string) => boolean;
}) {
  const [sizes, resize] = useState<Sizes>(() => db.read<Sizes>("water-sizes") ?? { cup: 200, bottle: 500 });
  const [form, open] = useState<Form | null>(null);
  const [sizing, size] = useState<Record<keyof Sizes, string> | null>(null);
  const rows = db.meals.waterOn(day),
    goal = db.meals.read().goals?.water,
    known = db.meals.known(day);
  const sum = rows.reduce((a, x) => a + x.ml, 0);
  const quick = (volume: number) =>
    change(() => db.meals.drink(volume, new Date().toISOString()), ml(volume) + " de água registrados.");
  function save({ water, volume, time }: Form) {
    const done = change(
      () => {
        const amount = volumeOf(volume);
        // The field shows minutes. Keep the original instant when it was not touched.
        const same = water && localTime(new Date(water.consumedAt)).slice(11) === time.trim();
        const at = same ? water.consumedAt : momentOf({ date: showDay(day), time });
        if (water) db.meals.correctWater(water.id, amount, at);
        else db.meals.drink(amount, at);
      },
      water ? "Correção salva." : "Água registrada.",
    );
    if (done) open(null);
  }
  function saveSizes(draft: Record<keyof Sizes, string>) {
    const done = change(() => {
      const next = { cup: volumeOf(draft.cup), bottle: volumeOf(draft.bottle) };
      db.write("water-sizes", next);
      resize(next);
    }, "Volumes salvos neste aparelho.");
    if (done) size(null);
  }
  return (
    <View style={s.card}>
      <Text style={s.tag}>ÁGUA</Text>
      <Text style={{ color: c.text, fontSize: 24, fontWeight: "900" }}>
        {known || rows.length ? ml(sum) : "—"}
        {!!goal && <Text style={s.muted}> · meta {ml(goal)}</Text>}
      </Text>
      <View style={s.row}>
        {day === today && (
          <>
            <Btn t={"＋ Copo · " + ml(sizes.cup)} label="Registrar um copo de água" go={() => quick(sizes.cup)} />
            <Btn
              t={"＋ Garrafa · " + ml(sizes.bottle)}
              label="Registrar uma garrafa de água"
              go={() => quick(sizes.bottle)}
            />
          </>
        )}
        <Btn
          t="Outro volume"
          go={() => open({ volume: "", time: day === today ? localTime().slice(11) : "" })}
        />
      </View>
      {form && (
        <View style={{ gap: 8 }}>
          <Text style={s.h}>{form.water ? "Corrigir água" : "Registrar água"}</Text>
          <View style={s.row}>
            <View style={s.grow}>
              <Field
                num
                label="Volume (ml)"
                value={form.volume}
                max={5}
                change={(x) => open({ ...form, volume: x.replace(/\D/g, "") })}
              />
            </View>
            <View style={s.grow}>
              <Field
                label="Horário da água"
                value={form.time}
                max={5}
                change={(time) => open({ ...form, time })}
              />
            </View>
          </View>
          <Btn t="Salvar água" on go={() => save(form)} />
          <Btn t="Cancelar" go={() => open(null)} />
        </View>
      )}
      {rows.map((x) => {
        const time = localTime(new Date(x.consumedAt)).slice(11);
        const name = ml(x.ml) + " às " + time;
        return (
          <View key={x.id} style={[s.row, { justifyContent: "space-between", alignItems: "center" }]}>
            <Text style={s.text}>
              {time} · {ml(x.ml)}
            </Text>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Btn
                t="Corrigir"
                label={"Corrigir água: " + name}
                go={() => open({ water: x, volume: String(x.ml), time })}
              />
              <Btn
                t="Excluir"
                label={"Excluir água: " + name}
                danger
                go={() => {
                  if (form?.water?.id === x.id) open(null);
                  change(() => db.meals.undrink(x.id), "Registro de água excluído.");
                }}
              />
            </View>
          </View>
        );
      })}
      {sizing ? (
        <View style={{ gap: 8 }}>
          <View style={s.row}>
            <View style={s.grow}>
              <Field
                num
                label="Meu copo (ml)"
                value={sizing.cup}
                max={5}
                change={(x) => size({ ...sizing, cup: x.replace(/\D/g, "") })}
              />
            </View>
            <View style={s.grow}>
              <Field
                num
                label="Minha garrafa (ml)"
                value={sizing.bottle}
                max={5}
                change={(x) => size({ ...sizing, bottle: x.replace(/\D/g, "") })}
              />
            </View>
          </View>
          <Btn t="Salvar volumes" on go={() => saveSizes(sizing)} />
          <Btn t="Cancelar" label="Cancelar volumes" go={() => size(null)} />
        </View>
      ) : (
        <Btn
          t="Ajustar copo e garrafa"
          go={() => size({ cup: String(sizes.cup), bottle: String(sizes.bottle) })}
        />
      )}
    </View>
  );
}
