import React, { useEffect, useRef, useState } from "react";
import { AppState, Text, View } from "react-native";
import { speech } from "../services/speech";
import { colors as c } from "../theme";
import { dictation, MAX_SECONDS, type Dictation } from "../utils/dictation";
import { Btn, s } from "./PlanEditor";

/** Dictates into a text field. The words appear there for review, and nothing is sent or saved. */
export function Dictate({
  add,
  live,
  off,
  label = "Ditar a refeição",
}: {
  add: (text: string) => void;
  // Lets the screen wait for the last words before saving or sending.
  live: (listening: boolean) => void;
  off?: boolean;
  label?: string;
}) {
  const [state, show] = useState<Dictation>({ phase: "idle", partial: "", error: "" });
  const latest = useRef(add);
  latest.current = add;
  const control = useRef<ReturnType<typeof dictation> | null>(null);
  useEffect(() => {
    if (!speech) return;
    const mine = (control.current = dictation(speech, (text) => latest.current(text), show));
    // The permission dialog also makes the app inactive. Only leaving it closes the microphone.
    const app = AppState.addEventListener("change", (x) => {
      if (x === "background") mine.abort();
    });
    return () => {
      app.remove();
      mine.dispose();
    };
  }, []);
  const listening = state.phase !== "idle";
  useEffect(() => {
    live(listening);
    return () => live(false);
  }, [listening]);
  if (!speech) return null;
  if (!listening)
    return (
      <View style={{ gap: 8 }}>
        <Btn t="Ditar" label={label} off={off} go={() => void control.current?.start()} />
        {!!state.error && (
          <Text accessibilityLiveRegion="assertive" style={{ color: c.red, fontSize: 15 }}>
            {state.error}
          </Text>
        )}
      </View>
    );
  const finishing = state.phase === "finishing";
  return (
    <View style={s.card}>
      <Text accessibilityLiveRegion="polite" style={s.tag}>
        {finishing ? "CONCLUINDO" : "OUVINDO EM PORTUGUÊS"}
      </Text>
      <Text style={s.muted}>
        Reconhecimento no próprio celular, sem guardar áudio. Até {MAX_SECONDS} segundos. O texto entra no campo acima
        para você conferir.
      </Text>
      {!!state.partial && <Text style={s.text}>{state.partial}</Text>}
      <Btn t={finishing ? "Concluindo…" : "Parar"} label="Parar de ditar" on off={finishing} go={() => control.current?.stop()} />
    </View>
  );
}
