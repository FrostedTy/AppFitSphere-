import { test } from "node:test";
import assert from "node:assert/strict";
import { appended, dictation, MAX_SECONDS } from "../src/utils/dictation.ts";

function setup(t, extra = {}) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const on = {},
    calls = [];
  const engine = {
    isRecognitionAvailable: () => true,
    supportsOnDeviceRecognition: () => true,
    supportsRecording: () => true,
    requestPermissionsAsync: async () => ({ granted: true }),
    start: (options) => calls.push(["start", options]),
    stop: () => calls.push(["stop"]),
    abort: () => calls.push(["abort"]),
    addListener: (event, listener) => {
      on[event] = listener;
      return { remove: () => delete on[event] };
    },
    ...extra,
  };
  const field = { text: "" },
    states = [];
  const control = dictation(engine, (x) => (field.text = appended(field.text, x, 2000)), (x) => states.push(x));
  const say = (text, isFinal = true) => on.result({ isFinal, results: [{ transcript: text }] });
  return { on, calls, field, control, say, now: () => states.at(-1), names: () => calls.map((x) => x[0]) };
}

test("spoken words are added after the text and never replace it", () => {
  assert.equal(appended("", "  arroz   e feijão ", 100), "arroz e feijão");
  assert.equal(appended("200 g de frango ", "arroz", 100), "200 g de frango arroz");
  assert.equal(appended("frango", "  ", 100), "frango");
  assert.equal(appended("abc", "def", 5), "abc d");
});
test("recognition stays on the device, continues after pauses and keeps no audio", async (t) => {
  const x = setup(t);
  await x.control.start();
  await x.control.start();
  assert.equal(x.calls.length, 1, "a second tap does nothing");
  const options = x.calls[0][1];
  assert.equal(options.lang, "pt-BR");
  assert.ok(options.requiresOnDeviceRecognition && options.continuous);
  assert.deepEqual(options.recordingOptions, { persist: false });
  x.on.start();
  x.say("duzentos gramas", false);
  assert.deepEqual([x.field.text, x.now().partial], ["", "duzentos gramas"]);
  x.say("200 gramas de frango");
  assert.deepEqual([x.field.text, x.now().partial], ["200 gramas de frango", ""]);
  x.say("e arroz");
  x.control.stop();
  assert.equal(x.now().phase, "finishing");
  x.say("com feijão");
  x.on.end();
  assert.equal(x.field.text, "200 gramas de frango e arroz com feijão");
  assert.deepEqual(x.now(), { phase: "idle", partial: "", error: "" });
  x.say("tarde demais");
  assert.ok(!x.field.text.includes("tarde"));
});
test("the microphone closes after the limit even when the recognizer does not answer", async (t) => {
  const x = setup(t);
  await x.control.start();
  x.on.start();
  x.say("arroz integral", false);
  t.mock.timers.tick(MAX_SECONDS * 1000 - 1);
  assert.equal(x.now().phase, "listening");
  t.mock.timers.tick(1);
  assert.deepEqual(x.names(), ["start", "stop"]);
  t.mock.timers.tick(3000);
  assert.deepEqual(x.names(), ["start", "stop", "abort"]);
  assert.equal(x.field.text, "arroz integral", "the last partial result is kept once");
  x.on.end();
  assert.equal(x.field.text, "arroz integral");
  // A timer from the finished session does not reach the next one.
  await x.control.start();
  x.on.start();
  t.mock.timers.tick(3000);
  assert.equal(x.now().phase, "listening");
});
test("problems are explained and never erase what was heard", async (t) => {
  for (const [error, message] of [["no-speech", /Não ouvi/], ["language-not-supported", /português não está instalado/], ["busy", /em uso/], ["client", /não funcionou/]]) {
    const x = setup(t);
    await x.control.start();
    x.on.error({ error });
    assert.match(x.now().error, message);
    assert.equal(x.now().phase, "idle");
    t.mock.timers.reset();
  }
  const x = setup(t);
  await x.control.start();
  x.on.start();
  x.say("arroz");
  x.on.error({ error: "no-speech" });
  assert.deepEqual([x.field.text, x.now().error], ["arroz", ""]);
});
test("without a local recognizer or permission nothing is captured", async (t) => {
  for (const extra of [
    { isRecognitionAvailable: () => false },
    { supportsOnDeviceRecognition: () => false },
    { supportsRecording: () => false },
    { requestPermissionsAsync: async () => ({ granted: false }) },
  ]) {
    const x = setup(t, extra);
    await x.control.start();
    assert.equal(x.calls.length, 0);
    assert.ok(x.now().error);
    t.mock.timers.reset();
  }
});
test("leaving during the permission request or the speech closes the microphone", async (t) => {
  let allow;
  const x = setup(t, { requestPermissionsAsync: () => new Promise((r) => (allow = () => r({ granted: true }))) });
  const pending = x.control.start();
  x.control.abort();
  allow();
  await pending;
  assert.deepEqual(x.names(), ["abort"]);
  t.mock.timers.reset();

  const y = setup(t);
  await y.control.start();
  y.on.start();
  y.say("meio prato", false);
  y.control.dispose();
  assert.deepEqual(y.names(), ["start", "abort"]);
  assert.equal(y.field.text, "meio prato");
  assert.deepEqual(y.on, {});
});
test("late events from an aborted session do not end the next one", async (t) => {
  const x = setup(t);
  await x.control.start();
  x.on.start();
  x.control.abort();
  await x.control.start();
  x.on.error({ error: "aborted" });
  x.on.end();
  assert.equal(x.now().phase, "listening");
  x.on.start();
  x.say("ovo");
  x.on.end();
  assert.deepEqual([x.field.text, x.now().phase], ["ovo", "idle"]);
});
