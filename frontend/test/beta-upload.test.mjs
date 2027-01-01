import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

// Runs the real api.ts as the beta build does, with device modules and the network replaced.
const origin = "https://fitsphere-synthetic-test.onrender.com";
const source = (text) => "data:text/javascript," + encodeURIComponent(text);
const replaced = {
  "@react-native-community/netinfo": source("export default { fetch: async () => ({ isConnected: true }) }"),
  "react-native": source('export const Platform = { OS: "android" }'),
  "expo-crypto": source('export const randomUUID = () => "id"'),
  "./token-storage": source("export const readTokens = async () => null, writeTokens = async () => {}"),
  "../../homologation.json": source("export const approvedOrigin = " + JSON.stringify(origin)),
};
registerHooks({
  resolve(name, context, next) {
    if (replaced[name]) return { url: replaced[name], shortCircuit: true };
    if (name.startsWith(".") && context.parentURL?.startsWith("file:")) {
      const url = new URL(name + ".ts", context.parentURL);
      if (existsSync(url)) return next(url.href, context);
    }
    return next(name, context);
  },
});
process.env.EXPO_PUBLIC_STAGE = "homologation";
process.env.EXPO_PUBLIC_API_URL = origin;
globalThis.__DEV__ = false;
// Replaced before the import: the health check keeps the fetch it finds when it loads.
const sent = [];
globalThis.fetch = async (url, options) => {
  if (!String(url).includes("/nutrition/") && !String(url).includes("/other"))
    return Response.json({ status: "ok", environment: "homologation", service: "hypertrophy-app-backend" });
  sent.push({ url, ...options });
  return Response.json({ items: [] });
};
const { apiRequest } = await import("../src/services/api.ts");
const photo = () => {
  const body = new FormData();
  body.append("image", new Blob(["x"], { type: "image/jpeg" }), "refeicao.jpg");
  return body;
};

test("beta sends the meal photo to the pinned server as a file, without following redirects", async () => {
  const body = photo();
  await apiRequest("/api/v1/nutrition/estimate", { method: "POST", body });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, origin + "/api/v1/nutrition/estimate");
  assert.equal(sent[0].body, body);
  assert.equal(sent[0].headers["Content-Type"], undefined);
  assert.equal(sent[0].redirect, "error");
});
test("beta refuses any other file before the network", async () => {
  sent.length = 0;
  for (const [path, method] of [
    ["/api/v1/nutrition/analyze", "POST"],
    ["/api/v1/nutrition/estimate", "PUT"],
    ["/api/v1/nutrition/estimate?x", "POST"],
    ["/api/v1/nutrition/estimate/../other", "POST"],
    ["/other", "POST"],
  ])
    await assert.rejects(apiRequest(path, { method, body: photo() }), { code: "CONFIG" });
  assert.equal(sent.length, 0);
});
