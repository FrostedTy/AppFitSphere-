import React, { useEffect, useRef, useState } from "react";
import { AppState, Platform, Text, View } from "react-native";
import { requireOptionalNativeModule } from "expo";
import type { ExpoSpeechRecognitionModule } from "expo-speech-recognition";
import { authorizeLocal, parseSpeech, type Command } from "../utils/voice";
import { fields, type Metric } from "../utils/plans";
import { Btn, s, Field } from "./PlanEditor";

const engine =
  Platform.OS === "web"
    ? null
    : requireOptionalNativeModule<typeof ExpoSpeechRecognitionModule>("ExpoSpeechRecognition");
export function Voice({ confirm }: { confirm: (command: Command) => void }) {
  const [visible, open] = useState(false),
    [text, change] = useState(""),
    [message, status] = useState(""),
    [live, setLive] = useState(false);
  const active = useRef(false),
    timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function stop() {
    const listening = active.current;
    active.current = false;
    setLive(false);
    clearTimeout(timeout.current);
    if (listening) engine?.abort();
  }
  useEffect(() => {
    if (!engine) return;
    const listeners = [
      engine.addListener("result", (e) => {
        if (active.current && e.isFinal) {
          change(e.results[0]?.transcript ?? "");
          stop();
        }
      }),
      engine.addListener("end", () => {
        active.current = false;
        clearTimeout(timeout.current);
        setLive(false);
      }),
      engine.addListener("error", () => {
        if (active.current) {
          status("Não foi possível reconhecer a fala local. Confira o idioma instalado.");
          stop();
        }
      }),
      AppState.addEventListener("change", (state) => {
        if (state !== "active") stop();
      }),
    ];
    return () => {
      listeners.forEach((x) => x.remove());
      stop();
    };
  }, []);
  async function listen() {
    if (active.current) return;
    active.current = true;
    status("");
    change("");
    setLive(true);
    try {
      if (!engine) throw Error("Voz indisponível neste ambiente. Use o teclado.");
      await authorizeLocal(engine.isRecognitionAvailable() && engine.supportsOnDeviceRecognition(), () =>
        engine.requestPermissionsAsync(),
      );
      if (!active.current || AppState.currentState !== "active") {
        stop();
        return;
      }
      timeout.current = setTimeout(stop, 15000);
      engine.start({
        lang: "pt-BR",
        requiresOnDeviceRecognition: true,
        continuous: false,
        interimResults: false,
        maxAlternatives: 1,
        recordingOptions: { persist: false },
      });
    } catch (e) {
      status((e as Error).message);
      stop();
    }
  }
  const parsed = parseSpeech(text);
  if (!visible) return <Btn t="Comando por voz" go={() => open(true)} />;
  return (
    <View style={s.card}>
      <Text accessibilityLiveRegion="polite" style={s.tag}>
        {live ? "OUVINDO EM PORTUGUÊS" : "COMANDO EM PORTUGUÊS"}
      </Text>
      <Text style={s.muted}>
        Somente reconhecimento no aparelho. Uma frase por vez, sem guardar áudio. Exemplo “Doze repetições com
        sessenta quilos”.
      </Text>
      {live ? (
        <Btn t="Ouvindo • cancelar" on go={stop} />
      ) : (
        <Btn t="Usar microfone" go={() => void listen()} />
      )}
      {!!message && (
        <Text accessibilityRole="alert" style={s.text}>
          {message}
        </Text>
      )}
      {!live && (
        <>
          <Field label="Conferir ou digitar comando" value={text} change={change} max={160} />
          {!!text && (
            <Text style={s.text}>
              {!parsed
                ? "Comando ambíguo ou incompleto. Revise."
                : parsed.finish
                  ? "Concluir a série com os valores exibidos"
                  : Object.entries(parsed.changes)
                      .map(
                        ([k, v]) =>
                          (k === "restSeconds" ? "Descanso realizado (s)" : fields[k as Metric][0]) + " " + v,
                      )
                      .join(" · ")}
            </Text>
          )}
          {parsed && (
            <Btn
              t={parsed.finish ? "Confirmar conclusão" : "Aplicar aos campos"}
              on
              go={() => {
                confirm(parsed);
                change("");
                open(false);
              }}
            />
          )}
        </>
      )}
      <Btn
        t="Cancelar comando"
        go={() => {
          stop();
          change("");
          open(false);
        }}
      />
    </View>
  );
}
