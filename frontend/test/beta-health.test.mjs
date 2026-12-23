import test from "node:test";
import assert from "node:assert/strict";
import health from "../src/services/beta-health.cjs";
const origin = "https://beta.example.org";
const ok = {
  ok: true,
  json: async () => ({
    environment: "homologation",
    service: "hypertrophy-app-backend",
    status: "ok",
  }),
};
test("one anonymous confirmation for parallel reads after a temporary startup response", async () => {
  let calls = 0,
    now = 100;
  const gate = health.betaHealth(origin, {
    time: () => now,
    delay: async () => {},
    request: async (url, options) => {
      assert.equal(url, origin + "/health");
      assert.equal(options.headers, undefined);
      return ++calls === 1 ? { ok: false, status: 503 } : ok;
    },
  });
  await Promise.all([gate.confirm(), gate.confirm(), gate.confirm()]);
  await gate.confirm();
  assert.equal(calls, 2);
  now += 30001;
  await gate.confirm();
  assert.equal(calls, 3);
});
test("redirect and explicit incompatible identity block without retries", async () => {
  for (const response of [
    { ...ok, redirected: true },
    { ...ok, url: "https://production.example.org/health" },
    { ...ok, json: async () => ({ status: "ok" }) },
  ]) {
    let count = 0;
    const gate = health.betaHealth(origin, {
      request: async () => {
        count++;
        return response;
      },
    });
    await assert.rejects(gate.confirm(), { code: "CONFIG" });
    assert.equal(count, 1);
  }
});
test("timeout is bounded and next foreground access can recover", async () => {
  let ready = false,
    attempts = 0;
  const gate = health.betaHealth(origin, {
    timeout: 2,
    delay: async () => {},
    request: (_url, { signal }) => {
      attempts++;
      return ready
        ? Promise.resolve(ok)
        : new Promise((_, reject) =>
            signal.addEventListener("abort", () => reject(Error())),
          );
    },
  });
  await assert.rejects(gate.confirm(), { code: "TIMEOUT" });
  assert.equal(attempts, 2);
  ready = true;
  await gate.confirm();
});
