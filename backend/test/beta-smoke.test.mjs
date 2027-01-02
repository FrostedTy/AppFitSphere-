import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { startDatabase } from "./database.js";
import { smoke } from "../scripts/beta-smoke.mjs";
import { importCatalog } from "../src/catalog/import.js";
import { catalog } from "../src/catalog/data.js";

test("Beta smoke rejects production before access and exercises a clean PostgreSQL deployment", async (t) => {
  await assert.rejects(smoke("https://api-fitsphere.onrender.com"), /destino/);
  const database = await startDatabase();
  let server, client;
  t.after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    await client?.$disconnect();
    await database.close();
  });
  const url = new URL(process.env.DATABASE_URL);
  assert.equal(url.hostname, "127.0.0.1");
  url.pathname = "/empty_test";
  process.env.DATABASE_URL = process.env.DIRECT_URL = url.href;
  client = (await import("../src/lib/prisma.js")).default;
  assert.equal((await importCatalog(client, { dryRun: false })).insert, catalog.length);
  assert.equal((await importCatalog(client, { dryRun: false })).unchanged, catalog.length);
  assert.equal(await client.exercise.count({ where: { official: true } }), catalog.length);
  server = (await import("../src/app.js")).default.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { env } = await import("../src/config/env.js"),
    origin = "http://127.0.0.1:" + server.address().port,
    seen = [],
    log = (label) => seen.push(label);
  await smoke(origin, log);
  assert.ok(seen.includes("troca desligada") && !seen.includes("trocar dia"));
  env.PLAN_SUGGESTIONS = env.LOAD_SUGGESTIONS = true;
  await smoke(origin, log, { suggestions: true });
  assert.ok(seen.includes("desfazer carga") && seen.includes("desfazer dia"));
  // The check must not leave anything behind on the real Beta.
  assert.equal(await client.user.count(), 0);
  for (const name of ["meal", "pantryItem", "recipe", "menuItem", "completeDay", "loadAdjustment", "dayChange", "mutationReceipt"])
    assert.equal(await client[name].count(), 0, name);
  assert.equal(await client.exercise.count(), catalog.length);
});
