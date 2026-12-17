import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { isDedicatedOrigin, isTestService } = require("../src/services/target.cjs");
const origin = "https://fitsphere-synthetic-test.onrender.com";
test("only a pinned dedicated HTTPS origin can receive beta traffic", () => {
  assert.ok(isDedicatedOrigin(origin, origin));
  assert.ok(!isDedicatedOrigin(origin, null));
  assert.ok(!isDedicatedOrigin(origin + "2", origin));
  for (const bad of [
    undefined,
    "",
    "https://api-fitsphere.onrender.com",
    "http://localhost",
    origin + "/",
    origin + ".invalid",
    origin + "?a",
    origin + ":443",
    origin.replace("//", "//user@"),
    origin.replace("https", "http"),
  ])
    assert.ok(!isDedicatedOrigin(bad, bad));
});
test("health requires explicit environment, service and status", () => {
  const data = { status: "ok", environment: "homologation", service: "hypertrophy-app-backend" };
  assert.ok(isTestService(data));
  for (const key of Object.keys(data)) assert.ok(!isTestService({ ...data, [key]: undefined }));
  assert.ok(!isTestService(null));
});
test("beta has independent Android identity and rejects missing or inconsistent configuration", (t) => {
  const config = require("../app.json").expo,
    pin = require("../homologation.json");
  const env = { ...process.env },
    previous = pin.approvedOrigin;
  t.after(() => {
    process.env = env;
    pin.approvedOrigin = previous;
    delete require.cache[require.resolve("../app.config.js")];
  });
  const resolve = () => {
    delete require.cache[require.resolve("../app.config.js")];
    return require("../app.config.js")({ config });
  };
  delete process.env.EAS_BUILD_PROFILE;
  delete process.env.EXPO_PUBLIC_STAGE;
  assert.equal(resolve().android.package, "com.gabriel.fitsphereapp");
  const profile = require("../eas.json").build.homologation;
  assert.equal(profile.android.buildType, "apk");
  assert.equal(profile.distribution, "internal");
  process.env.EAS_BUILD_PROFILE = "homologation";
  process.env.EXPO_PUBLIC_API_URL = origin;
  pin.approvedOrigin = origin;
  assert.throws(resolve, /bloqueada/);
  Object.assign(process.env, profile.env);
  assert.equal(resolve().android.package, "com.gabriel.fitsphereapp.beta");
  assert.equal(resolve().android.allowBackup, false);
  assert.equal(resolve().name, "Fit Sphere Beta");
  pin.approvedOrigin = null;
  assert.throws(resolve, /bloqueada/);
});


import { restDeadline } from "../src/utils/execution.ts";
test("reopening or reconciling only restores a future active rest with opt-in", () => {
  const run = { ended: null, rest: { end: 200, paused: null } };
  assert.equal(restDeadline(run, true, 100), 200);
  assert.equal(restDeadline(run, false, 100), undefined);
  assert.equal(restDeadline(run, true, 200), undefined);
  assert.equal(restDeadline(undefined, true, 100), undefined);
  assert.equal(restDeadline({ ...run, ended: 90 }, true, 100), undefined);
  assert.equal(restDeadline({ ...run, rest: { end: 200, paused: 50 } }, true, 100), undefined);
});
