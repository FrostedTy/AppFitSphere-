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
  await assert.rejects(authorizeLocal(false, denied), /indisponível/);
  assert.equal(asks, 0);
  await assert.rejects(authorizeLocal(true, denied), /permissão/);
  assert.equal(asks, 1);
});
