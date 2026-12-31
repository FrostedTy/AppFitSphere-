import type { Target } from "./plans";
const names =
  "zero um dois tres quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove".split(
    " ",
  );
const tens = "vinte trinta quarenta cinquenta sessenta setenta oitenta noventa".split(" ");
const hundreds =
  "cento duzentos trezentos quatrocentos quinhentos seiscentos setecentos oitocentos novecentos".split(" ");
const small = new Map(names.map((s, i) => [s, i]));
small.set("uma", 1);
small.set("duas", 2);
small.set("catorze", 14);
function integer(s: string): number {
  if (/^\d{1,5}$/.test(s)) return Number(s);
  if (s === "cem") return 100;
  if (small.has(s)) return small.get(s)!;
  const [first, ...rest] = s.split(" e ");
  const high = hundreds.indexOf(first);
  if (high >= 0) {
    if (!rest.length) return high === 0 ? NaN : (high + 1) * 100;
    const more = integer(rest.join(" e "));
    return more > 0 && more < 100 ? (high + 1) * 100 + more : NaN;
  }
  const n = tens.indexOf(first);
  if (n < 0 || rest.length > 1) return NaN;
  const units = small.get(rest[0]) ?? NaN;
  return rest.length === 0 ? (n + 2) * 10 : units > 0 && units < 10 ? (n + 2) * 10 + units : NaN;
}
// "Meio" only follows a whole number. "Meia" is left out: it also means six when spoken.
function number(s: string) {
  if (s === "meio") return 0.5;
  if (s.endsWith(" e meio")) return integer(s.slice(0, -7)) + 0.5;
  const [whole, frac, ...more] = s.split(/ virgula |[,.]/);
  if (more.length) return NaN;
  const base = integer(whole);
  if (frac === undefined) return base;
  const digits = /^\d{1,2}$/.test(frac)
    ? frac
    : frac.startsWith("zero ")
      ? "0" + integer(frac.slice(5))
      : String(integer(frac));
  return /^\d{1,2}$/.test(digits) ? Number(base + "." + digits) : NaN;
}
export type Command = { changes: Partial<Target>; finish: boolean };
export function parseSpeech(text: string): Command | null {
  const s = text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[.!]$/, "")
    .replace(/\s+/g, " ");
  if (s.length > 160) return null;
  if (s === "serie concluida") return { changes: {}, finish: true };
  const result = (changes: Partial<Target>) => ({ changes, finish: false });
  const reps = s.match(/^(.+?) (?:repeticoes|repeticao|reps?)(?: com (.+?)\s*(?:quilos?|kg)( e meio)?)?$/);
  if (reps) {
    const n = integer(reps[1]),
      weight = reps[2] ? number(reps[2] + (reps[3] ?? "")) : undefined;
    if (!(n > 0 && n <= 1000) || (weight !== undefined && !(weight >= 0 && weight <= 2000))) return null;
    return result({ repetitions: String(n), ...(weight !== undefined ? { weightKg: String(weight) } : {}) });
  }
  const effort = s.match(/^(rir|rpe) (.+)$/);
  if (effort) {
    const n = number(effort[2]);
    if (!(n <= 10 && n >= (effort[1] === "rir" ? 0 : 1)) || (effort[1] === "rir" && !Number.isInteger(n)))
      return null;
    return result({ [effort[1]]: String(n) });
  }
  const rest = s.match(/^descanso (?:de )?(.+?) (segundos?|minutos?)( e meio)?$/);
  if (rest) {
    const amount = rest[1] + (rest[3] ?? "");
    const n = rest[2].startsWith("min") ? number(amount) * 60 : integer(amount);
    if (Number.isInteger(n) && n > 0 && n <= 86400) return result({ restSeconds: String(n) });
  }
  return null;
}
export function applySpeech(before: Target, command: Command | null, confirmed: boolean) {
  if (!confirmed || !command) return before;
  return { ...before, ...command.changes };
}
type LocalSpeech = {
  isRecognitionAvailable: () => boolean;
  supportsOnDeviceRecognition: () => boolean;
  supportsRecording: () => boolean;
  requestPermissionsAsync: () => Promise<{ granted: boolean }>;
};
/** Used by workout commands and meal dictation. The microphone is only requested when the audio cannot leave the device. */
export async function authorizeLocal(engine: LocalSpeech) {
  // The library reports recording support from Android 13 on. Before that, "on device" is only a preference and
  // the system may use a recognizer that sends the audio out.
  if (!engine.supportsRecording())
    throw Error("A voz exige Android 13 ou mais novo, para o áudio não sair do aparelho. Use o registro manual.");
  if (!engine.isRecognitionAvailable() || !engine.supportsOnDeviceRecognition())
    throw Error("Reconhecimento local indisponível. Use o registro manual.");
  if (!(await engine.requestPermissionsAsync()).granted) throw Error("Microfone sem permissão. Use o registro manual.");
}
