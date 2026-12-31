import React, { useState } from "react";
import { Text, View } from "react-native";
import { colors as c } from "../theme";
import { exportAccount } from "../services/auth";
import { ApiError } from "../services/session";
import { chooseDestination } from "../services/save-file";
import type { TrainingService } from "../services/training";
import { Btn, s } from "./PlanEditor";

export function MyData({ db, token }: { db: TrainingService; token: string }) {
  const [busy, lock] = useState(false),
    [done, finish] = useState(""),
    [error, fail] = useState("");
  async function download() {
    lock(true);
    finish("");
    fail("");
    try {
      const save = await chooseDestination();
      if (!save) return;
      await db.flush(true);
      const data = await exportAccount(token);
      const name = "fit-sphere-dados-" + new Date().toISOString().slice(0, 19).replace(/:/g, "-") + ".json";
      save(name, JSON.stringify(data, null, 2));
      const unsent =
        db.list().some((x) => x.pending.length) ||
        !!db.body.read().queue.length ||
        !!db.meals.read().queue.length ||
        !!db.profile.read().queue.length;
      finish(
        "Arquivo " +
          name +
          " salvo." +
          (unsent ? " Ele não inclui o que ainda não foi enviado deste aparelho." : ""),
      );
    } catch (e) {
      fail(
        e instanceof ApiError
          ? e.message
          : "Não foi possível salvar o arquivo. Escolha outra pasta ou confira o espaço disponível.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <View style={s.card}>
      <Text style={s.tag}>MEUS DADOS</Text>
      <Text style={s.muted}>
        Um arquivo com o que o servidor guarda da sua conta: perfil, treinos, fichas, medidas e refeições. Fotos
        corporais ficam de fora, porque só existem no aparelho. Guarde o arquivo em um lugar seguro.
      </Text>
      <Btn t={busy ? "Preparando arquivo…" : "Baixar meus dados"} off={busy} go={() => void download()} />
      {!!done && (
        <Text accessibilityLiveRegion="polite" style={s.text}>
          {done}
        </Text>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: c.red, fontSize: 15 }}>
          {error}
        </Text>
      )}
    </View>
  );
}
