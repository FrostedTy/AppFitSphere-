import React, { useEffect, useRef, useState } from "react";
import { Linking, Text, View } from "react-native";
import { canScan, scanBarcode } from "../services/scanner";
import { ApiError } from "../services/session";
import { colors as c } from "../theme";
import { barcodeOf, foodOf, lookupMessages, type Lookup } from "../utils/barcode";
import type { Food } from "../utils/foods";
import { Btn, Field, s } from "./PlanEditor";

const noAnswer = "Sem resposta do servidor. Confira a internet ou volte e digite os valores da embalagem.";

export function BarcodeCard({
  lookup,
  found,
}: {
  lookup: (code: string) => Promise<Lookup>;
  found: (food: Food) => void;
}) {
  const [code, type] = useState(""),
    [busy, work] = useState(false),
    [error, fail] = useState("");
  const [camera] = useState(canScan);
  // An answer that arrives after leaving the search is dropped.
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  async function run(read: () => Promise<string | null>) {
    fail("");
    work(true);
    try {
      const raw = await read();
      if (raw === null || !here.current) return;
      type(raw);
      const answer = await lookup(barcodeOf(raw));
      if (!here.current) return;
      if (answer.status !== "found") return fail(lookupMessages[answer.status]);
      type("");
      found(foodOf(answer.product));
    } catch (e) {
      // Without an answer from the server, the way forward is to type the values.
      const silent = e instanceof ApiError && (!e.status || e.status >= 500);
      if (here.current) fail(e instanceof Error && !silent ? e.message : noAnswer);
    } finally {
      if (here.current) work(false);
    }
  }
  return (
    <View style={s.card}>
      <Text style={s.tag}>PRODUTO COM CÓDIGO DE BARRAS</Text>
      {camera && <Btn t="Ler código com a câmera" off={busy} go={() => void run(scanBarcode)} />}
      <View style={s.row}>
        <Field
          num
          label={camera ? "Ou digite os números do código" : "Números do código"}
          value={code}
          max={20}
          change={(x) => {
            type(x.replace(/[^\d]/g, ""));
            fail("");
          }}
        />
      </View>
      <Btn t={busy ? "Buscando…" : "Buscar produto"} off={busy || !code} go={() => void run(async () => code)} />
      {!!error && (
        <Text accessibilityLiveRegion="assertive" style={{ color: c.red, fontSize: 15 }}>
          {error}
        </Text>
      )}
      <Text style={s.muted}>
        Precisa de internet. Só o número do código é enviado ao Open Food Facts, sem dados seus.
      </Text>
      <Text
        accessibilityRole="link"
        style={[s.muted, { textDecorationLine: "underline" }]}
        onPress={() => void Linking.openURL("https://br.openfoodfacts.org").catch(() => {})}
      >
        Fonte dos produtos: Open Food Facts, dados abertos sob a licença ODbL.
      </Text>
    </View>
  );
}
