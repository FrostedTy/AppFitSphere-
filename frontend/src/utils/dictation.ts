import { authorizeLocal } from "./voice.ts";

type Result = { isFinal: boolean; results: { transcript: string }[] };
type Subscription = { remove: () => void };
/** The part of expo-speech-recognition used here. Tests provide a fake one. */
export type SpeechEngine = {
  isRecognitionAvailable: () => boolean;
  supportsOnDeviceRecognition: () => boolean;
  supportsRecording: () => boolean;
  requestPermissionsAsync: () => Promise<{ granted: boolean }>;
  start: (options: object) => void;
  stop: () => void;
  abort: () => void;
  addListener: {
    (event: "result", listener: (e: Result) => void): Subscription;
    (event: "error", listener: (e: { error: string }) => void): Subscription;
    (event: "start" | "end", listener: () => void): Subscription;
  };
};
export type Dictation = { phase: "idle" | "listening" | "finishing"; partial: string; error: string };
export const MAX_SECONDS = 60;
const GRACE = 3000;
const idle: Dictation = { phase: "idle", partial: "", error: "" };
const silence = "Não ouvi nada. Tente de novo mais perto do microfone ou digite.";
const problems: Record<string, string> = {
  "no-speech": silence,
  "speech-timeout": silence,
  "language-not-supported":
    "O português não está instalado no reconhecimento de voz deste celular. Instale nas configurações do Android ou digite.",
  "not-allowed": "Microfone sem permissão. Digite a refeição.",
  busy: "O microfone está em uso por outro app. Tente de novo ou digite.",
};

/** Adds spoken words after what is already in the field. */
export function appended(before: string, spoken: string, max: number) {
  const words = spoken.replace(/\s+/g, " ").trim();
  if (!words) return before;
  return (before.trimEnd() + (before.trim() ? " " : "") + words).slice(0, max);
}

/**
 * Longer speech than a workout command. Each finished part goes to the field at once, so nothing is lost if the
 * recognizer stops early. Nothing is sent or saved here.
 */
export function dictation(engine: SpeechEngine, add: (text: string) => void, show: (state: Dictation) => void) {
  let state = idle,
    heard = false,
    // Native events carry no session. Until this one starts, an "end" belongs to the previous one.
    started = false,
    session = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const update = (patch: Partial<Dictation>) => show((state = { ...state, ...patch }));
  const take = (text: string) => {
    if (!text.trim()) return;
    heard = true;
    add(text);
  };
  function finish(error = "") {
    if (state.phase === "idle") return;
    session++;
    clearTimeout(timer);
    // Without a final result, the last partial one is all there is.
    take(state.partial);
    update({ ...idle, error: heard ? "" : error });
  }
  function abort() {
    if (state.phase === "idle") return;
    finish();
    engine.abort();
  }
  function stop() {
    if (state.phase !== "listening") return;
    if (!started) return abort();
    update({ phase: "finishing" });
    clearTimeout(timer);
    // Some recognizers never answer. The microphone must not stay open.
    timer = setTimeout(() => {
      finish(silence);
      engine.abort();
    }, GRACE);
    engine.stop();
  }
  const listeners = [
    engine.addListener("start", () => {
      if (state.phase !== "idle") started = true;
    }),
    engine.addListener("result", (e) => {
      if (state.phase === "idle") return;
      started = true;
      const text = e.results[0]?.transcript ?? "";
      if (e.isFinal) take(text);
      update({ partial: e.isFinal ? "" : text });
    }),
    engine.addListener("end", () => {
      if (started) finish(silence);
    }),
    engine.addListener("error", ({ error }) => {
      // Sent by our own abort, possibly after another session began.
      if (error === "aborted") return;
      finish(problems[error] ?? "O ditado não funcionou agora. Tente de novo ou digite.");
    }),
  ];
  async function start() {
    if (state.phase !== "idle") return;
    const mine = ++session;
    heard = started = false;
    update({ ...idle, phase: "listening" });
    try {
      // Before Android 13, the system may use a recognizer that sends the audio out.
      await authorizeLocal(
        engine.isRecognitionAvailable() && engine.supportsOnDeviceRecognition() && engine.supportsRecording(),
        () => engine.requestPermissionsAsync(),
      );
      if (mine !== session) return;
      timer = setTimeout(stop, MAX_SECONDS * 1000);
      engine.start({
        lang: "pt-BR",
        requiresOnDeviceRecognition: true,
        continuous: true,
        interimResults: true,
        maxAlternatives: 1,
        recordingOptions: { persist: false },
      });
    } catch (e) {
      if (mine === session) finish(e instanceof Error ? e.message : problems["not-allowed"]);
    }
  }
  return {
    start,
    stop,
    abort,
    dispose() {
      abort();
      listeners.forEach((x) => x.remove());
    },
  };
}
