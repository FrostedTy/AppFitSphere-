import { test } from "node:test";
import assert from "node:assert/strict";
import { parseSpeech, applySpeech, authorizeLocal } from "../src/utils/voice.ts";
test("speech transcript numbers, kg, RIR, RPE and rest", () => {
  for (const [phrase, expected] of [
    ["Doze repetições com sessenta quilos.", { repetitions: "12", weightKg: "60" }],
    ["Dez repetições com vinte e cinco vírgula cinco quilos.", { repetitions: "10", weightKg: "25.5" }],
    ["8 reps com 12,75kg", { repetitions: "8", weightKg: "12.75" }],
    ["RIR dois.", { rir: "2" }],
    ["RPE oito vírgula cinco", { rpe: "8.5" }],
    ["Descanso de noventa segundos.", { restSeconds: "90" }],
    ["Descanso dois minutos", { restSeconds: "120" }],
    ["Dez repetições com vinte e dois e meio quilos", { repetitions: "10", weightKg: "22.5" }],
    ["Dez repetições com vinte e dois quilos e meio.", { repetitions: "10", weightKg: "22.5" }],
    ["10 repetições com 22 kg e meio", { repetitions: "10", weightKg: "22.5" }],
    ["10 reps com 22 e meio kg", { repetitions: "10", weightKg: "22.5" }],
    ["Oito repetições com cento e dois quilos e meio", { repetitions: "8", weightKg: "102.5" }],
    ["Oito repetições com vinte e meio quilos", { repetitions: "8", weightKg: "20.5" }],
    ["Oito repetições com um quilo e meio", { repetitions: "8", weightKg: "1.5" }],
    ["Oito repetições com meio quilo", { repetitions: "8", weightKg: "0.5" }],
    ["RPE oito e meio", { rpe: "8.5" }],
    ["Descanso de um minuto e meio", { restSeconds: "90" }],
    ["Descanso dois e meio minutos", { restSeconds: "150" }],
    ["Descanso de meio minuto", { restSeconds: "30" }],
  ])
    assert.deepEqual(parseSpeech(phrase)?.changes, expected);
});
test("ambiguous speech and invalid units never modify data", () => {
  for (const x of [
    "10 ou 12 repetições",
    "vinte cinco repetições",
    "RIR onze",
    "10 reps com 3",
    "RPE menos dois",
    "12 reps com 10,3,4 kg",
    "Série concluída talvez",
    "-10 repetições",
    "dez e meio repetições",
    "dez repetições e meio",
    "10 reps com 22,5 e meio kg",
    "10 reps com 22 e meio quilos e meio",
    "10 reps com meio quilo e meio",
    "10 reps com 22 e meia quilos",
    "10 reps com vinte dois quilos e meio",
    "10 reps com 2000 quilos e meio",
    "RIR dois e meio",
    "RPE dez e meio",
    "Descanso de noventa segundos e meio",
    "Descanso de noventa e meio segundos",
    "Descanso de 1,33 minutos",
  ])
    assert.equal(parseSpeech(x), null);
  const before = { kind: "work", repetitions: "5" };
  const command = parseSpeech("oito repetições");
  assert.equal(applySpeech(before, command, false), before);
  assert.equal(applySpeech(before, command, true).repetitions, "8");
  assert.equal(parseSpeech("Série concluída.").finish, true);
});
test("missing module or permission refusal never starts capture", async () => {
  let asks = 0;
  const denied = async () => {
    asks++;
    return { granted: false };
  };
  const engine = {
    isRecognitionAvailable: () => true,
    supportsOnDeviceRecognition: () => true,
    supportsRecording: () => true,
    requestPermissionsAsync: denied,
  };
  // Android 12 has a local recognizer but does not guarantee its use.
  await assert.rejects(authorizeLocal({ ...engine, supportsRecording: () => false }), /Android 13/);
  await assert.rejects(authorizeLocal({ ...engine, supportsOnDeviceRecognition: () => false }), /indisponível/);
  await assert.rejects(authorizeLocal({ ...engine, isRecognitionAvailable: () => false }), /indisponível/);
  assert.equal(asks, 0);
  await assert.rejects(authorizeLocal(engine), /permissão/);
  assert.equal(asks, 1);
  await authorizeLocal({ ...engine, requestPermissionsAsync: async () => ({ granted: true }) });
});
