import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { startDatabase } from "./database.js";

let db, prisma, server, base, a, b, privateId, officialId, mealDay;
const credentials = (name) => ({ email: name + "@example.org", password: "local-test-only" });
async function call(user, method, path, body, status = 200, key) {
  const res = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(user && { Authorization: "Bearer " + user.accessToken }),
      ...(key && { "Idempotency-Key": key }),
    },
    body: JSON.stringify(body),
  });
  const value = await res.json().catch(() => null);
  assert.equal(res.status, status, method + " " + path + " " + res.status + " expected " + status);
  return value;
}
const get = (user, path, status) => call(user, "GET", path, undefined, status);
const post = (user, path, data, status = 201, key) => call(user, "POST", path, data, status, key);
const patch = (user, path, data, status) => call(user, "PATCH", path, data, status);
const del = (user, path, status = 204) => call(user, "DELETE", path, undefined, status);

before(async () => {
  db = await startDatabase();
  prisma = (await import("../src/lib/prisma.js")).default;
  const app = (await import("../src/app.js")).default;
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api/v1";
  a = await post(null, "/auth/register", { name: "Ana", ...credentials("ana") });
  b = await post(null, "/auth/register", { name: "Bob", ...credentials("bob") });
  privateId = (await post(a, "/exercises", { name: "Private" })).id;
  officialId = (await prisma.exercise.create({ data: { name: "Official", official: true } })).id;
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await prisma?.$disconnect();
  await db?.close();
});
test("empty deploy and populated migration preserve accounts, IDs and completed sets", async () => {
  const old = await prisma.workout.findUnique({
    where: { id: db.ids[1] },
    include: { exercises: { include: { sets: true } } },
  });
  assert.equal(old.userId, db.ids[0]);
  assert.ok(old.finishedAt);
  assert.equal(old.exercises[0].exerciseName, "Legacy curl");
  assert.equal(old.exercises[0].sets[0].id, db.ids[4]);
  assert.equal(Number(old.exercises[0].sets[0].weightKg), 55);
  assert.equal((await get(a, "/exercises?search=Legacy")).page.total, 0);
});
test("database refuses active ownerless or mixed scope", async () => {
  for (const data of [{ name: "x" }, { name: "x", official: true, ownerId: a.user.id }])
    await assert.rejects(prisma.exercise.create({ data }), /exercise_scope/);
});
test("registration, invalid password and login", async () => {
  assert.notEqual(a.user.id, b.user.id);
  assert.ok(!a.user.passwordHash);
  await post(null, "/auth/login", { ...credentials("bob"), password: "invalid-password" }, 401);
  const login = await post(null, "/auth/login", credentials("bob"), 200);
  assert.equal((await get(login, "/auth/me")).user.id, b.user.id);
});
test("missing and expired JWT", async () => {
  await get(null, "/workouts", 401);
  const accessToken = jwt.sign({ sub: a.user.id }, process.env.JWT_SECRET, {
    issuer: "hipertrofia-app-api",
    expiresIn: -1,
  });
  assert.equal((await get({ accessToken }, "/auth/me", 401)).error, "TOKEN_EXPIRED");
});
test("concurrent refresh retries rotate once, reuse revokes only this device", async () => {
  const device = await post(null, "/auth/login", credentials("ana"), 200);
  const refreshToken = device.refreshToken;
  const data = { refreshToken, requestId: randomUUID() };
  const [first, second] = await Promise.all([1, 2].map(() => post(null, "/auth/refresh", data, 200)));
  assert.ok(first.refreshToken === second.refreshToken && refreshToken !== first.refreshToken);
  assert.equal(await prisma.refreshToken.count({ where: { hash: refreshToken } }), 0);
  await get(first, "/auth/me");
  await post(null, "/auth/refresh", { refreshToken, requestId: randomUUID() }, 401);
  await get(first, "/auth/me", 401);
  await post(null, "/auth/refresh", { refreshToken: first.refreshToken, requestId: randomUUID() }, 401);
  await get(a, "/auth/me");
});
test("sign-in removes only this account's old receipts; logout revokes both tokens", async () => {
  const [old, recent, other] = [randomUUID(), randomUUID(), randomUUID()];
  const days = (n) => new Date(Date.now() - n * 86400000);
  await prisma.mutationReceipt.createMany({
    data: [
      { userId: a.user.id, key: old, digest: "x", createdAt: days(181) },
      { userId: a.user.id, key: recent, digest: "x", createdAt: days(179) },
      { userId: b.user.id, key: other, digest: "x", createdAt: days(181) },
    ],
  });
  const login = await post(null, "/auth/login", credentials("ana"), 200);
  const left = await prisma.mutationReceipt.findMany({ where: { key: { in: [old, recent, other] } } });
  assert.deepEqual(left.map((x) => x.key).sort(), [recent, other].sort());
  await post(null, "/auth/logout", { refreshToken: login.refreshToken }, 204);
  await get(login, "/auth/me", 401);
  await post(null, "/auth/refresh", { refreshToken: login.refreshToken, requestId: randomUUID() }, 401);
});
test("official entries read-only and private entries invisible", async () => {
  for (const user of [a, b]) {
    await get(user, "/exercises/" + officialId);
    await del(user, "/exercises/" + officialId, 404);
    await patch(user, "/exercises/" + officialId, { name: "bad" }, 404);
  }
  assert.equal((await get(b, "/exercises?search=Private")).page.total, 0);
  await get(b, "/exercises/" + privateId, 404);
  await del(b, "/exercises/" + privateId, 404);
  await patch(b, "/exercises/" + privateId, { name: "bad" }, 404);
  assert.equal((await get(a, "/exercises/" + privateId)).ownerId, a.user.id);
  await get(b, "/progression/exercises/" + privateId, 404);
});
test("strict inputs and forged ownership", async () => {
  await post(a, "/exercises", { name: "bad", ownerId: b.user.id }, 400);
  await post(a, "/exercises", { name: "bad", official: true }, 400);
  await post(a, "/workouts", { name: "bad", userId: b.user.id }, 400);
  await get(a, "/exercises/bad", 400);
  await get(a, "/workouts?limit=1000", 400);
});
test("no cross-account association, including templates", async () => {
  const w = await post(b, "/workouts", { name: "B" });
  await post(b, "/workouts/" + w.id + "/exercises", { exerciseId: privateId }, 404);
  await post(b, "/templates", { name: "B", exercises: [{ exerciseId: privateId }] }, 404);
  await get(a, "/workouts/" + w.id, 404);
  await del(a, "/workouts/" + w.id, 404);
});
test("template reuse, optimistic editing, duplicate and snapshots", async () => {
  const exercise = await post(a, "/exercises", { name: "Curl" });
  const targets = [
    { repetitions: 10, weightKg: 50, restSeconds: 90, rir: 2, rpe: 8 },
    { repetitions: 8, weightKg: 55 },
  ];
  const t = await post(a, "/templates", {
    name: "Upper",
    split: "A",
    weekdays: [1, 3],
    exercises: [{ exerciseId: exercise.id, sets: targets }],
  });
  const path = "/templates/" + t.id;
  await get(b, path, 404);
  await post(b, path + "/sessions", {}, 404);
  await patch(b, path, { version: 1, name: "bad" }, 404);
  await del(b, path, 404);
  const copy = await post(a, path + "/duplicate", {});
  assert.notEqual(copy.id, t.id);
  const w = await post(a, path + "/sessions", {});
  const workout = "/workouts/" + w.id;
  const item = workout + "/exercises/" + w.exercises[0].id;
  for (const set of w.exercises[0].sets) await patch(a, item + "/sets/" + set.id, { completed: true });
  await post(a, workout + "/finish", {}, 200);
  await patch(a, path, { name: "Updated", version: 1 });
  await patch(a, path, { version: 1, name: "stale" }, 409);
  await patch(a, "/exercises/" + exercise.id, { name: "New curl" });
  const next = await post(a, path + "/sessions", {});
  assert.notEqual(next.id, w.id);
  assert.equal(next.exercises[0].exercise.name, "New curl");
  assert.equal(next.exercises[0].sets[0].completed, false);
  await del(a, "/exercises/" + exercise.id);
  await get(a, "/exercises/" + exercise.id, 404);
  await post(a, path + "/sessions", {}, 409);
  await del(a, path);
  const history = await get(a, workout);
  assert.equal(history.name, "Upper");
  assert.equal(history.exercises[0].exercise.name, "Curl");
  const set = history.exercises[0].sets[0];
  assert.deepEqual([set.rir, set.rpe, set.restSeconds, set.completed], [2, 8, 90, true]);
  assert.equal((await get(a, "/progression/exercises/" + exercise.id)).sessions[0].totalVolumeKg, 940);
  await del(a, workout, 409);
  await del(a, item, 409);
  await patch(a, workout, { name: "bad" }, 409);
  await patch(a, item + "/sets/" + set.id, { completed: false }, 409);
  await post(a, workout + "/start", {}, 409);
});
test("state transitions, reorder, deletion and concurrent inserts", async () => {
  const w = await post(a, "/workouts", { name: "A" });
  const path = "/workouts/" + w.id,
    items = path + "/exercises";
  const ids = [];
  for (const exerciseId of [privateId, officialId, privateId])
    ids.push((await post(a, items, { exerciseId })).id);
  await del(a, items + "/" + ids[1]);
  await patch(a, items + "/" + ids[2], { order: 0 });
  assert.deepEqual(
    (await get(a, path)).exercises.map((e) => e.id),
    [ids[2], ids[0]],
  );
  const sets = items + "/" + ids[2] + "/sets";
  await post(a, path + "/finish", {}, 409);
  const data = { setNumber: 1, repetitions: 10, completed: true };
  await post(a, sets, data, 409);
  await post(a, path + "/start", {}, 200);
  await post(a, path + "/finish", {}, 409);
  await post(a, sets, { ...data, rir: 11 }, 400);
  const results = await Promise.all(
    [1, 2].map(() =>
      fetch(base + sets, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.accessToken },
        body: JSON.stringify(data),
      }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  const second = await post(a, sets, { ...data, setNumber: 2 });
  await patch(a, sets + "/" + second.id, { setNumber: 1 });
  assert.equal((await get(a, path)).exercises[0].sets[0].id, second.id);
  await del(b, sets + "/" + second.id, 404);
  await del(a, sets + "/" + second.id);
  await post(a, sets, { ...data, setNumber: 2 });
  await post(a, path + "/finish", {}, 200);
  await post(a, path + "/finish", {}, 409);
});
test("receipt rollback, replay and unique positions", async () => {
  const key = randomUUID();
  await post(a, "/workouts", {}, 400, key);
  const w = await post(a, "/workouts", { name: "Once" }, 201, key);
  await post(a, "/workouts", { name: "Once" }, 409, key);
  assert.equal(await prisma.workout.count({ where: { name: "Once" } }), 1);
  const data = { workoutId: w.id, exerciseId: officialId, exerciseName: "Official", order: 0 };
  await assert.rejects(
    prisma.$transaction([prisma.workoutExercise.create({ data }), prisma.workoutExercise.create({ data })]),
    { code: "P2002" },
  );
  assert.equal((await get(a, "/workouts/" + w.id)).exercises.length, 0);
});
test("nutrition and weight isolation without Gemini", async () => {
  await post(a, "/progress/body-weight", { weightKg: 75 });
  assert.equal((await get(b, "/progress/body-weight")).entries.length, 0);
  const meal = await prisma.meal.create({
    data: {
      userId: a.user.id,
      source: "TEXT",
      calories: 100,
      proteinGrams: 10,
      carbohydratesGrams: 10,
      fatGrams: 2,
    },
  });
  // The day is explicit because the suite may run across midnight UTC.
  const day = meal.consumedAt.toISOString().slice(0, 10);
  mealDay = "/nutrition/history?date=" + day;
  assert.equal((await get(b, mealDay)).meals.length, 0);
  assert.equal((await get(a, mealDay)).meals.length, 1);
  const today = await get(a, "/nutrition/history");
  assert.equal(today.meals.length, today.date === day ? 1 : 0);
  await post(a, "/nutrition/analyze", { description: "rice" }, 503);
  await post(b, "/nutrition/analyze", { description: "rice", userId: a.user.id }, 400);
  await get(a, "/workouts");
});

test("expired refresh session rejects both credentials", async () => {
  const login = await post(null, "/auth/login", credentials("ana"), 200);
  const id = jwt.decode(login.accessToken).sid;
  await prisma.authSession.update({ where: { id }, data: { expiresAt: new Date(0) } });
  await get(login, "/auth/me", 401);
  await post(null, "/auth/refresh", { refreshToken: login.refreshToken, requestId: randomUUID() }, 401);
});

test("request limits, CORS and sensitive response headers", async () => {
  const response = await fetch(base + "/auth/me", { headers: { Authorization: "Bearer " + a.accessToken } });
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.get("x-content-type-options"), "nosniff");
  const denied = await fetch(base + "/exercises", { headers: { Origin: "https://unknown.invalid" } });
  assert.equal(denied.status, 403);
  await post(a, "/exercises", { name: "x".repeat(1048577) }, 413);
  await get(a, "/nutrition/history?userId=" + b.user.id, 400);
  await get(a, "/progress/body-weight?userId=" + b.user.id, 400);
});

test("different concurrent reorder requests serialize within the same account", async () => {
  const workout = await post(b, "/workouts", { name: "Order" });
  const path = "/workouts/" + workout.id;
  const items = path + "/exercises";
  const created = await Promise.all([1, 2, 3].map(() => post(b, items, { exerciseId: officialId })));
  await Promise.all(created.map((x) => patch(b, items + "/" + x.id, { order: 1 })));
  const rows = (await get(b, path)).exercises;
  assert.deepEqual(
    rows.map((x) => x.order),
    [0, 1, 2],
  );
  assert.equal(new Set(rows.map((x) => x.id)).size, 3);
});

test("concurrent replay of one session start creates only one record", async () => {
  const t = await post(a, "/templates", { name: "Repeat" });
  const key = randomUUID();
  const results = await Promise.all(
    [1, 2].map(() =>
      fetch(base + "/templates/" + t.id + "/sessions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + a.accessToken,
          "Idempotency-Key": key,
        },
        body: "{}",
      }),
    ),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal(await prisma.workout.count({ where: { templateId: t.id } }), 1);
});

test("test harness rejects externally configured database addresses", async () => {
  // startDatabase has already set both variables to its own local addresses.
  await assert.rejects(startDatabase(), /Remove database variables/);
});

test("real mobile session coordinator renews against the local API", async () => {
  const { createSessionStore, ApiError } = await import("../../frontend/src/services/session.ts");
  const login = await post(null, "/auth/login", credentials("ana"), 200);
  const { sid, sub } = jwt.decode(login.accessToken);
  const key = jwt.sign({ sid, sub }, process.env.JWT_SECRET, {
    issuer: "hipertrofia-app-api",
    expiresIn: -1,
  });
  let saved = null;
  const store = createSessionStore({
    uuid: randomUUID,
    read: async () => saved,
    write: async (value) => {
      saved = value;
    },
    renew: ({ refreshToken, requestId }) => post(null, "/auth/refresh", { refreshToken, requestId }, 200),
    revoke: (refreshToken) => post(null, "/auth/logout", { refreshToken }, 204),
  });
  await store.login(key, login.refreshToken);
  const readProfile = async (access) => {
    const result = await fetch(base + "/auth/me", { headers: { Authorization: "Bearer " + access } });
    const body = await result.json();
    if (!result.ok) throw new ApiError(result.status, body.error, body.message);
    return body.user.id;
  };
  assert.deepEqual(await Promise.all([store.request(key, readProfile), store.request(key, readProfile)]), [
    sub,
    sub,
  ]);
  const renewed = saved;
  assert.ok(renewed.refreshToken !== login.refreshToken);
  await store.logout();
  assert.equal(saved, null);
  await get(renewed, "/auth/me", 401);
});

import { catalog, compile, source, normalize } from "../src/catalog/data.js";
import { importCatalog } from "../src/catalog/import.js";
import { rankAlternatives } from "../src/catalog/compatibility.js";
const search = (user, query) => get(user, "/exercises?" + new URLSearchParams(query));
const first = async (q) => (await search(a, { search: q })).items[0];
const fav = (user, id, method = "PUT", status = 200) =>
  call(user, method, "/exercises/" + id + "/favorite", undefined, status);

test("catalog: stable identity, licensed data, distinct normalized names and classification", () => {
  assert.ok(catalog.length >= 300);
  const second = compile();
  for (const k of ["sourceKey", "id", "name", "english"])
    assert.equal(new Set(catalog.map((e) => normalize(e[k]))).size, catalog.length);
  assert.deepEqual(
    catalog.map((e) => e.id),
    second.map((e) => e.id),
  );
  assert.ok(catalog.every((e) => e.pattern && e.equipment.length && !e.secondary.includes(e.muscleGroup)));
  assert.throws(() => compile(undefined, { ...source, license: "unknown" }));
  assert.throws(() => compile([{ pattern: "bad" }]));
  assert.equal(normalize(" TrÍCePs  na  polia! "), "triceps na polia");
});
test("catalog: dry run, isolated seed, idempotence, targeted update and preservation", async () => {
  const prior = await prisma.exercise.count();
  assert.equal((await importCatalog(prisma)).insert, catalog.length);
  assert.equal(await prisma.exercise.count(), prior);
  assert.equal((await importCatalog(prisma, { dryRun: false })).insert, catalog.length);
  assert.equal((await importCatalog(prisma, { dryRun: false })).unchanged, catalog.length);
  assert.equal(await prisma.exercise.count(), prior + catalog.length);
  await prisma.exercise.update({ where: { id: catalog[0].id }, data: { cue: "outdated" } });
  assert.equal((await importCatalog(prisma, { dryRun: false })).update, 1);
  assert.equal((await get(a, "/exercises/" + privateId)).ownerId, a.user.id);
  assert.equal(
    (await prisma.workoutExercise.findUnique({ where: { id: db.ids[3] } })).exerciseName,
    "Legacy curl",
  );
});
test("stage 2 private exercise and template survive migration and repeated imports", async () => {
  const prior = await prisma.workoutTemplate.findUniqueOrThrow({
    where: { id: db.ids[6] },
    include: { exercises: { include: { exercise: true } } },
  });
  const item = prior.exercises[0].exercise;
  assert.equal(prior.userId, db.ids[0]);
  assert.equal(item.id, db.ids[5]);
  assert.equal(item.ownerId, prior.userId);
  assert.equal(item.official, false);
  assert.equal(item.archivedAt, null);
  assert.deepEqual(item.searchTerms, ["triceps antigo"]);
  assert.equal((await search(a, { search: "triceps antigo" })).page.total, 0);
});
test("search: exact aliases, English, typo, partial, accents, distinct hinge exercises", async () => {
  for (const q of ["supino", "bench press", "supnio", "SUPINO RETO COM BARRA"])
    assert.equal((await first(q)).name, "Supino reto com barra");
  assert.equal((await first("squat")).name, "Agachamento livre com barra");
  assert.equal((await first("pulldown")).name, "Puxada alta aberta");
  assert.notEqual((await first("Stiff")).id, (await first("Terra romeno")).id);
  assert.deepEqual(await search(a, { search: "tríceps" }), await search(a, { search: "Triceps" }));
  assert.ok((await search(a, { search: "inclina" })).page.total > 2);
});
test("combined filters, stable pagination and details", async () => {
  const options = await get(a, "/exercises/filters");
  assert.ok(options.equipment.includes("Barra W"));
  assert.equal((await search(a, { pattern: "Adução de ombro" })).page.total, 2);
  const query = {
    muscleGroup: "Peitoral",
    secondary: "Tríceps",
    equipment: "Halteres",
    scope: "Oficiais",
    category: "Musculação",
    movement: "Dinâmico",
    pattern: "Empurrar horizontal",
    kind: "Composto",
    limit: 2,
  };
  const page = await search(a, query);
  assert.ok(page.page.total > 2);
  assert.deepEqual(await search(a, query), page);
  const next = await search(a, { ...query, offset: 2 });
  assert.ok(next.items.every((e) => !page.items.some((x) => x.id === e.id)));
  const item = await get(a, "/exercises/" + page.items[0].id);
  assert.ok(item.related.length && item.source.license === "Unlicense");
  assert.ok((await search(a, { ...query, difficulty: item.difficulty })).items.some((e) => e.id === item.id));
  assert.equal((await search(a, { ...query, offset: 999 })).page.total, page.page.total);
});
test("favorites persist per account, are idempotent and enforce authorization", async () => {
  const { id } = await first("bench press");
  await fav(a, id);
  await fav(a, id);
  assert.equal((await search(a, { favorites: true })).page.total, 1);
  assert.equal((await search(b, { favorites: true })).page.total, 0);
  assert.equal((await get(a, "/exercises/" + id)).favorite, true);
  await fav(b, privateId, "PUT", 404);
  await fav(b, privateId, "DELETE", 404);
  await fav(a, id, "DELETE");
  assert.equal((await search(a, { favorites: true })).page.total, 0);
  await patch(a, "/exercises/" + id, { name: "bad" }, 404);
  await del(a, "/exercises/" + id, 404);
});
test("private editing, atomic batch, snapshots and archive cleanup", async () => {
  const local = await post(a, "/exercises", {
    name: "Variação única",
    muscleGroup: "Peitoral",
    equipment: ["Polia"],
  });
  await patch(a, "/exercises/" + local.id, { name: "Variação editada", equipment: ["Halteres"] });
  assert.equal((await search(b, { search: "variacao editada" })).page.total, 0);
  assert.equal(
    (await search(a, { scope: "Personalizados", equipment: "Halteres", search: "variacao" })).items[0].id,
    local.id,
  );
  await fav(a, local.id);
  const other = await post(b, "/exercises", { name: "Other" });
  const workout = await post(a, "/workouts", { name: "Batch" });
  const path = "/workouts/" + workout.id + "/exercises/batch";
  await post(a, path, { exerciseIds: [local.id, other.id], expectedCount: 0 }, 404);
  const ids = [local.id, catalog[0].id];
  const result = await post(a, path, { exerciseIds: ids, expectedCount: 0 });
  assert.deepEqual(
    result.exercises.map((x) => x.exerciseId),
    ids,
  );
  await post(a, path, { exerciseIds: ids, expectedCount: 0 }, 409);
  await del(a, "/exercises/" + local.id);
  assert.equal(await prisma.exerciseFavorite.count({ where: { exerciseId: local.id } }), 0);
  assert.equal((await get(a, "/workouts/" + workout.id)).exercises[0].exercise.name, "Variação editada");
});
test("alternatives: ranking, constraints, ownership and equipment", () => {
  const [bar, db] = catalog;
  const fly = catalog.find((e) => e.name === "Crucifixo reto com halteres");
  const ctx = { userId: a.user.id, available: db.equipment };
  const unknown = { ...db, id: "unknown", pattern: null };
  const hidden = { ...db, id: "hidden", ownerId: b.user.id, official: false };
  const candidates = [
    unknown,
    fly,
    db,
    hidden,
    { ...db, id: "old", archivedAt: new Date() },
    catalog.find((e) => e.name === "Supino reto na máquina"),
  ];
  const ranked = rankAlternatives(bar, candidates, ctx);
  assert.deepEqual(
    ranked.map((x) => x.id),
    [db.id, fly.id],
  );
  assert.ok(ranked[0].compatible && !ranked[1].compatible && ranked[0].score > ranked[1].score);
  assert.deepEqual(ranked, rankAlternatives(bar, candidates.reverse(), ctx));
  assert.equal(rankAlternatives(bar, [db], { ...ctx, restricted: [db.id], favorites: [db.id] }).length, 0);
  assert.equal(rankAlternatives(bar, [db], { ...ctx, needsReview: true }).length, 0);
  assert.equal(rankAlternatives(bar, [db], { ...ctx, available: ["Halteres"] }).length, 0);
});
test("catalog: own exercises are not credited to the licensed release", async () => {
  const own = catalog.filter((e) => e.sourceKey.startsWith("fitsphere:"));
  assert.ok(own.length && own.length < catalog.length);
  assert.equal((await get(a, "/exercises/" + own[0].id)).source.name, "Fit Sphere");
  assert.equal((await get(a, "/exercises/" + catalog[0].id)).source.name, "Free Exercise DB");
  assert.equal((await get(a, "/exercises/" + privateId)).source, null);
});
test("catalog benchmark: 5 warmups, 50 sequential authenticated pages over loopback", async () => {
  const samples = [],
    queries = [
      {},
      { search: "supino" },
      { equipment: "Halteres", kind: "Composto" },
      { search: "triceps" },
      { search: "squat" },
    ];
  for (let i = 0; i < 55; i++) {
    const start = performance.now();
    const result = await search(a, { ...queries[i % 5], limit: 20 });
    if (i >= 5) samples.push(performance.now() - start);
    assert.ok(result.items.length > 0 && result.items.length <= 20);
  }
  samples.sort((a, b) => a - b);
  console.log("Catalog HTTP ms", { p50: samples[24], p95: samples[47], max: samples[49] });
});

test("plans: prior favorites and legacy prescriptions survive the incremental migration", async () => {
  const favorite = await prisma.exerciseFavorite.findUniqueOrThrow({
    where: { userId_exerciseId: { userId: db.ids[0], exerciseId: db.ids[5] } },
  });
  assert.equal(favorite.userId, db.ids[0]);
  const set = await prisma.setPrescription.findFirstOrThrow({ where: { item: { templateId: db.ids[6] } } });
  assert.equal(set.kind, "work");
  assert.equal(Number(set.weightKg), 32.5);
  assert.equal(set.repetitions, 8);
});
const planBase = { name: "Força", split: "AB", available: [1, 3, 5], workouts: [] };
const block4 = (id, sets = []) => ({ name: "A", weekdays: [1, 5], exercises: [{ exerciseId: id, sets }] });
const create4 = (workouts = [], status = 201, key) =>
  post(a, "/plans", { ...planBase, workouts }, status, key);
const put4 = (user, path, data, status, key) => call(user, "PUT", path, data, status, key);
test("plans: empty draft, repeated weekdays, isolation, stale and concurrent writes", async () => {
  // Start a fresh HTTP instance for this suite. Keep the real 300/minute limiter enabled.
  await new Promise((resolve) => server.close(resolve));
  const app = (await import("../src/app.js?plans")).default;
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api/v1";
  const key = randomUUID(),
    p = await create4([], 201, key),
    url = "/plans/" + p.id;
  await create4([], 409, key);
  await get(b, url, 404);
  await put4(b, url, { ...planBase, version: 1 }, 404);
  const w = block4(privateId, [
    { repetitions: 6, maxReps: 8, kind: "warmup" },
    { weightKg: 30, rpe: 7.5, rir: 2, restSeconds: 70 },
  ]);
  w.exercises.unshift({ exerciseId: catalog[0].id, sets: [] });
  const draft = { ...planBase, version: 1, workouts: [w] };
  const e = await put4(a, url, draft);
  assert.deepEqual(e.workouts[0].weekdays, [1, 5]);
  assert.equal(e.workouts[0].exercises[1].sets[0].maxReps, 8);
  await put4(a, url, draft, 409);
  const updated = {
    ...draft,
    version: 2,
    workouts: [{ ...w, id: e.workouts[0].id, exercises: w.exercises.reverse() }],
  };
  const results = await Promise.all(
    [1, 2].map(() =>
      fetch(base + url, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + a.accessToken },
        body: JSON.stringify(updated),
      }),
    ),
  );
  assert.deepEqual(results.map((x) => x.status).sort(), [200, 409]);
  const current = await get(a, url);
  assert.equal(current.workouts[0].exercises[0].exerciseId, privateId);
  await patch(a, "/templates/" + e.workouts[0].id, { version: 2, name: "bypass" }, 404);
});
test("plans: duplicate independent, active, archive, restore, safe delete", async () => {
  const p = await create4([block4(privateId, [{ repetitions: 10 }])]),
    url = "/plans/" + p.id;
  const copy = await post(a, url + "/duplicate", { version: 1 });
  assert.notEqual(p.workouts[0].exercises[0].sets[0].id, copy.workouts[0].exercises[0].sets[0].id);
  const state = (id, action, version) => post(a, "/plans/" + id + "/state", { action, version }, 200);
  await state(p.id, "activate", 1);
  await state(copy.id, "activate", 1);
  assert.equal((await get(a, url)).active, null);
  await state(copy.id, "archive", 2);
  await state(copy.id, "restore", 3);
  await state(copy.id, "archive", 4);
  await state(copy.id, "delete", 5);
  await get(a, "/plans/" + copy.id, 404);
  assert.equal((await get(a, url)).workouts.length, 1);
});
test("plans: invalid days, cross-account exercises and mode validation", async () => {
  const w = block4(privateId);
  await create4([w, w], 400);
  await create4([{ ...w, weekdays: [2] }], 400);
  await create4([{ ...w, id: randomUUID() }], 400);
  await create4([block4((await post(b, "/exercises", { name: "Only B" })).id)], 404);
  for (const s of [
    { repetitions: 8, maxReps: 7 },
    { rpe: 11 },
    { rir: -1 },
    { weightKg: 10, addedKg: 2 },
    { seconds: 0 },
    { completed: true },
  ])
    await create4([block4(privateId, [s])], 400);
  for (const [mode, good, bad] of [
    ["Tempo", { seconds: 30 }, { repetitions: 12 }],
    ["Distância", { meters: 20 }, { repetitions: 8 }],
    ["Assistência e repetições", { assistanceKg: 12, bodyweight: true }, { weightKg: 3 }],
    ["Carga adicional e repetições", { addedKg: 10 }, { assistanceKg: 3 }],
    ["Peso corporal e repetições", { bodyweight: true }, { meters: 1 }],
  ]) {
    const id = catalog.find((x) => x.tracking === mode).id;
    await create4([block4(id, [bad])], 400);
    await create4([block4(id, [good])]);
  }
});
test("plans: immutable targets, separate actuals, history survives edits", async () => {
  const p = await create4([block4(catalog[0].id, [{ weightKg: 25, repetitions: 10 }])]),
    path = "/plans/" + p.id;
  const body = { version: 1, workoutId: p.workouts[0].id },
    key = randomUUID();
  await post(b, path + "/sessions", body, 404);
  const w = await post(a, path + "/sessions", body, 201, key);
  await post(a, path + "/sessions", body, 409, key);
  assert.deepEqual(w.exercises[0].sets, []);
  const url = "/workouts/" + w.id;
  await post(a, url + "/exercises/" + w.exercises[0].id + "/sets", {
    setNumber: 1,
    weightKg: 15,
    repetitions: 8,
    completed: true,
  });
  await post(a, url + "/finish", {}, 200);
  await put4(a, path, { ...planBase, version: 1 });
  await post(a, path + "/state", { version: 2, action: "archive" }, 200);
  await post(a, path + "/state", { version: 3, action: "delete" }, 409);
  const old = await get(a, url);
  assert.equal(old.prescription.exercises[0].sets[0].weightKg, 25);
  assert.equal(old.exercises[0].sets[0].weightKg, 15);
});
test("plans: persistent preferences, restrictions override favorites, temporary blocks and ranking", async () => {
  const [bar, dumb] = catalog;
  const alternatives = (reason = "variation", blocked = []) =>
    post(a, "/plans/alternatives", { exerciseId: bar.id, reason, blocked }, 200);
  const path = "/plans/preferences",
    preferences = await get(a, path);
  await put4(
    b,
    path + "/save",
    { ...preferences, entries: [{ exerciseId: privateId, kind: "reject" }] },
    404,
  );
  await fav(a, dumb.id);
  const choice = (await alternatives()).find((x) => x.id === dumb.id);
  assert.equal(choice.tier, "similar");
  assert.ok(choice.reasons.includes("Favorito"));
  assert.ok(!(await alternatives("busy", ["Halteres"])).some((x) => x.id === dumb.id));
  assert.deepEqual(await alternatives("discomfort"), []);
  for (const kind of ["reject", "avoid", "restrict"]) {
    const next = await put4(a, path + "/save", {
      ...preferences,
      entries: [{ exerciseId: dumb.id, kind, reason: "other" }],
    });
    assert.equal((await get(a, path)).entries[0].kind, kind);
    assert.deepEqual((await get(b, path)).entries, []);
    assert.ok(!(await alternatives()).some((x) => x.id === dumb.id));
    preferences.version = next.version;
  }
  await put4(a, path + "/save", { ...preferences, equipment: [] });
  await put4(a, path + "/save", preferences, 409);
  assert.deepEqual(await alternatives("missing", ["Peso corporal"]), []);
  await put4(a, path + "/save", { ...preferences, version: preferences.version + 1 });
});
test("profile: validation, isolation, replay, stale writes and older clients", async () => {
  const { equipmentNames, levels } = await import("../../frontend/src/utils/profile.ts");
  const { options } = await import("../src/catalog/data.js");
  assert.deepEqual([...equipmentNames].sort(), [...options.equipment].sort());
  assert.deepEqual(levels, options.difficulty);
  const path = "/plans/profile",
    prefsPath = "/plans/preferences";
  const others = await get(b, path);
  const before = await get(a, prefsPath);
  const { version, ...start } = await get(a, path);
  assert.deepEqual([start.goal, start.days, start.minutes, start.places], [null, [], null, []]);
  assert.equal(version, before.version);
  const answers = {
    owner: a.user.id,
    version,
    goal: "strength",
    experience: "Intermediário",
    days: [1, 3, 5],
    minutes: 60,
    places: ["gym"],
    equipment: ["Halteres", "Banco reto"],
  };
  await get(null, path, 401);
  for (const bad of [
    { goal: "cure" },
    { days: [1, 1] },
    { days: [8] },
    { minutes: 5 },
    { places: ["moon"] },
    { equipment: ["Foguete"] },
    { condition: "x" },
  ])
    await put4(a, path + "/save", { ...answers, ...bad }, 400, randomUUID());
  await put4(a, path + "/save", answers, 400);
  await put4(b, path + "/save", answers, 403, randomUUID());
  const key = randomUUID();
  const first = await put4(a, path + "/save", answers, 200, key);
  assert.deepEqual(first, { version: version + 1 });
  assert.deepEqual(await put4(a, path + "/save", answers, 200, key), first);
  await put4(a, path + "/save", { ...answers, goal: "habit" }, 409, randomUUID());
  const { owner: _owner, ...expected } = answers;
  assert.deepEqual(await get(a, path), { ...expected, version: version + 1 });
  assert.deepEqual(await get(b, path), others);
  // Beta 3 reads and returns only its own fields. That must neither fail nor erase the profile.
  const shared = await get(a, prefsPath);
  assert.deepEqual(Object.keys(shared).sort(), ["entries", "equipment", "experience", "version"]);
  assert.deepEqual(shared.equipment, answers.equipment);
  assert.deepEqual(shared.entries, before.entries);
  const old = await put4(a, prefsPath + "/save", { ...shared, equipment: ["Polia"] });
  assert.ok(!("profile" in old));
  const after = await get(a, path);
  assert.deepEqual([after.goal, after.days, after.equipment], ["strength", [1, 3, 5], ["Polia"]]);
  const reset = { ...answers, ...start, equipment: null, experience: null, version: after.version };
  await put4(a, path + "/save", reset, 200, randomUUID());
  assert.equal((await get(a, path)).goal, null);
});
test("plans: persisted substitution clears the old targets but preserves the original session", async () => {
  const [bar, dumb] = catalog;
  const p = await create4([block4(bar.id, [{ weightKg: 32.5, repetitions: 8 }])]);
  const path = "/plans/" + p.id;
  const w = await post(a, path + "/sessions", { version: 1, workoutId: p.workouts[0].id });
  const draft = { ...planBase, version: 1, workouts: [{ ...block4(dumb.id), id: p.workouts[0].id }] };
  const saved = await put4(a, path, draft);
  assert.deepEqual(saved.workouts[0].exercises[0].sets, []);
  const original = await get(a, "/workouts/" + w.id);
  assert.equal(original.prescription.exercises[0].id, bar.id);
  assert.equal(original.prescription.exercises[0].sets[0].weightKg, 32.5);
  await get(b, "/workouts/" + w.id, 404);
  await post(b, "/plans/alternatives", { exerciseId: privateId, reason: "other", blocked: [] }, 404);
  await post(a, "/plans/alternatives", { exerciseId: bar.id, reason: "busy", blocked: [] }, 400);
});
test("plans: authenticated local read benchmark", async () => {
  const p = await create4([block4(catalog[0].id, [{ repetitions: 10 }])]);
  const samples = [];
  for (let i = 0; i < 33; i++) {
    const start = performance.now();
    await get(a, "/plans/" + p.id);
    if (i >= 3) samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  console.log("Plan HTTP ms", samples[14], samples[28], samples[29]);
});

function executionFixture(move = catalog[0]) {
  const item = {
    id: randomUUID(),
    exerciseId: move.id,
    name: move.name,
    mode: move.tracking,
    group: move.muscleGroup,
    equipment: move.equipment,
    secondary: move.secondary,
    instructions: move.instructions,
    notes: "",
    skipped: false,
    targets: [],
    sets: [],
  };
  return {
    id: randomUUID(),
    name: "Execução",
    started: Date.now() - 60000,
    paused: null,
    pausedMs: 0,
    ended: null,
    notes: "",
    rest: null,
    items: [item],
    initial: [{ id: item.id, exerciseId: item.exerciseId, notes: "", targets: [] }],
  };
}
const pushRun = (run, base = 0, status = 200, key = randomUUID(), user = a, owner = user.user.id) =>
  put4(user, "/execution", { run, base, owner }, status, key);
const done = (data) => ({ id: randomUUID(), done: true, data });
test("sync: start, duplicate receipt after lost response, revision conflict and isolation", async () => {
  const run = executionFixture(),
    key = randomUUID();
  const ack = await pushRun(run, 0, 200, key);
  assert.deepEqual(await pushRun(run, 0, 200, key), ack);
  await pushRun(run, 0, 409);
  await pushRun(run, 1, 404, randomUUID(), b);
  await pushRun(run, 1, 403, randomUUID(), b, a.user.id);
  await patch(a, "/workouts/" + run.id, { name: "bypass" }, 409);
  const bad = executionFixture();
  bad.items[0].exerciseId = bad.initial[0].exerciseId = privateId;
  await pushRun(bad, 0, 404, randomUUID(), b);
  const row = done({ weightKg: 30, repetitions: 8, rir: 2, rpe: 8, restSeconds: 60 });
  run.items[0].sets = [row];
  await pushRun(run, 1);
  row.data.weightKg = 35;
  await pushRun(run, 2);
  run.items[0].sets = [];
  await pushRun(run, 3, 400);
  row.done = false;
  run.items[0].sets = [row];
  await pushRun(run, 3);
  run.items[0].sets = [];
  await pushRun(run, 4);
});
test("sync: swap after set, finish partial, preserve targets and history", async () => {
  const run = executionFixture(),
    first = run.items[0],
    next = executionFixture(catalog[1]).items[0];
  first.sets.push(done({ weightKg: 21, repetitions: 8, rir: 3 }));
  await pushRun(run);
  next.replaces = first.id;
  run.items.push(next);
  await pushRun(run, 1, 400);
  first.skipped = true;
  run.ended = Date.now();
  const key = randomUUID();
  await pushRun(run, 1, 200, key);
  await pushRun(run, 1, 200, key);
  const result = await get(a, "/workouts/" + run.id);
  assert.equal(result.exercises[0].sets[0].weightKg, 21);
  assert.equal(result.exercises[1].sets.length, 0);
  assert.equal(result.prescription.initial[0].exerciseId, first.exerciseId);
  await pushRun(run, 2, 409);
  await del(a, "/workouts/" + run.id, 409);
});
test("sync: incomplete metrics rejected, timed and distance sessions retained", async () => {
  for (const [mode, data] of [
    ["Tempo", { seconds: 25 }],
    ["Distância", { meters: 40 }],
    ["Assistência e repetições", { assistanceKg: 5, repetitions: 6 }],
    ["Carga adicional e repetições", { addedKg: 5, repetitions: 4 }],
    ["Carga e repetições", { weightKg: 0, repetitions: 5 }],
  ]) {
    const run = executionFixture(catalog.find((e) => e.tracking === mode));
    run.items[0].sets = [done({})];
    run.ended = Date.now();
    await pushRun(run, 0, 400);
    run.items[0].sets = [done(data)];
    await pushRun(run);
    const result = await get(a, "/workouts/" + run.id);
    assert.equal(result.exercises[0].sets[0].completed, true);
  }
});
test("sync: a large session projects 50 exercises and 500 sets atomically", async () => {
  const run = executionFixture();
  run.items = Array.from({ length: 50 }, () => ({
    ...executionFixture().items[0],
    sets: Array.from({ length: 10 }, () => done({ weightKg: 25, repetitions: 8 })),
  }));
  run.initial = [];
  run.ended = Date.now();
  const t = performance.now();
  await pushRun(run);
  console.log("Projection ms", performance.now() - t);
  const saved = await get(a, "/workouts/" + run.id);
  assert.equal(saved.exercises.flatMap((x) => x.sets).length, 500);
});

test("offline plan through SQLite, lost HTTP acknowledgement, restart and PostgreSQL projection", async (t) => {
  const { DatabaseSync } = await import("node:sqlite");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const { unlinkSync } = await import("node:fs");
  const { training, sqlite } = await import("../../frontend/src/utils/local.ts");
  const { startPlan } = await import("../../frontend/src/utils/execution.ts");
  const { numbers } = await import("../../frontend/src/utils/plans.ts");
  const path = join(tmpdir(), "fitsphere-" + randomUUID() + ".db");
  let file;
  const open = () => {
    file = new DatabaseSync(path);
    return training(
      sqlite({
        execSync: (q) => file.exec(q),
        getFirstSync: (q, ...args) => file.prepare(q).get(...args),
        getAllSync: (q, ...args) => file.prepare(q).all(...args),
        runSync: (q, ...args) => file.prepare(q).run(...args),
      }),
      a.user.id,
      randomUUID,
    );
  };
  let store = open();
  t.after(() => {
    if (file.isOpen) file.close();
    unlinkSync(path);
  });
  const move = catalog.find((x) => x.tracking === "Carga e repetições");
  const plan = await create4([block4(move.id, [{ weightKg: 25, repetitions: 10, restSeconds: 60 }])]);
  store.write("cache", { plans: [plan] });
  file.close();
  store = open();
  const [cached] = store.read("cache").plans;
  const run = startPlan(cached, cached.workouts[0], randomUUID, numbers);
  assert.equal(run.items[0].sets.length, 0);
  store.record(run);
  assert.throws(() => store.record(startPlan(cached, cached.workouts[0], randomUUID, numbers)));
  const send = (body, key) => put4(a, "/execution", body, 200, key);
  const first = store.get(run.id).pending[0].key;
  await assert.rejects(
    store.drain(run.id, async (body, key) => {
      await send(body, key);
      throw Error("lost ACK");
    }),
    /lost ACK/,
  );
  file.close();
  store = open();
  assert.equal(store.get(run.id).pending[0].key, first);
  const item = run.items[0];
  store.record({
    ...run,
    ended: Date.now(),
    items: [{ ...item, sets: [done({ repetitions: 8, weightKg: 22.5, rir: 1 })] }],
  });
  await store.drain(run.id, send);
  assert.equal(store.get(run.id).revision, 2);
  assert.equal(store.get(run.id).pending.length, 0);
  const saved = await get(a, "/workouts/" + run.id);
  assert.equal(saved.exercises[0].sets.length, 1);
  assert.equal(saved.exercises[0].sets[0].weightKg, 22.5);
  assert.deepEqual(await get(a, "/plans/" + plan.id), plan);
  await put4(a, "/plans/" + plan.id, { ...planBase, version: plan.version });
  assert.equal((await get(a, "/workouts/" + run.id)).prescription.initial[0].targets[0].weightKg, 25);
});

test("large downloaded plan: 500 targets stay independent from actual sets", async () => {
  const { startPlan } = await import("../../frontend/src/utils/execution.ts");
  const { numbers } = await import("../../frontend/src/utils/plans.ts");
  const move = catalog.find((x) => x.tracking === "Carga e repetições");
  const exercises = Array.from({ length: 50 }, () => ({
    exerciseId: move.id,
    sets: Array.from({ length: 10 }, () => ({ repetitions: 8, weightKg: 20, restSeconds: 90 })),
  }));
  const t = performance.now();
  const created = await create4([{ name: "A", weekdays: [1], exercises }]);
  const u = performance.now();
  const plan = await get(a, "/plans/" + created.id);
  const v = performance.now();
  const run = startPlan(plan, plan.workouts[0], randomUUID, numbers);
  console.log("Large plan create/read/start ms", u - t, v - u, performance.now() - v);
  assert.equal(run.initial.flatMap((x) => x.targets).length, 500);
  assert.equal(run.items.flatMap((x) => x.sets).length, 0);
  await pushRun(run);
  run.items[0].sets = [done({ repetitions: 6, weightKg: 18 })];
  run.ended = Date.now();
  await pushRun(run, 1);
  const saved = await get(a, "/workouts/" + run.id);
  assert.equal(saved.exercises.flatMap((x) => x.sets).length, 1);
});

test("progress: stable keyset pagination, ownership, closed sessions only", async () => {
  const one = executionFixture(),
    two = executionFixture();
  for (const r of [one, two]) {
    r.ended = one.ended ?? Date.now();
    r.items[0].sets = [done({ weightKg: 20, repetitions: 5 })];
    await pushRun(r);
  }
  const ids = [];
  let url = "/progress/history?limit=1";
  for (let i = 0; i < 2; i++) {
    const q = await get(a, url);
    assert.ok(q.items[0].run.ended);
    ids.push(q.items[0].run.id);
    url = "/progress/history?limit=1&" + new URLSearchParams(q.next);
  }
  assert.deepEqual(ids, [one.id, two.id].sort().reverse());
  assert.ok(!(await get(b, "/progress/history")).items.some((x) => ids.includes(x.run.id)));
  await get(a, "/progress/history?limit=26", 400);
  await get(a, "/progress/history?id=" + one.id, 400);
});
test("body: measurements without weight, replay, legacy weight filter, deletion and isolation", async () => {
  const url = "/progress/body",
    id = randomUUID(),
    key = randomUUID();
  const op = {
    action: "add",
    id,
    owner: a.user.id,
    weightKg: null,
    measurements: { waist: 78.25 },
    measuredAt: new Date().toISOString(),
    notes: null,
  };
  for (const bad of [{}, { waist: 0 }, { waist: 10.123 }, { extra: 1 }])
    await put4(a, url, { ...op, measurements: bad }, 400, randomUUID());
  await put4(b, url, op, 403, randomUUID());
  await put4(a, url, op, 200, key);
  await put4(a, url, op, 200, key);
  assert.equal((await get(a, url)).items.filter((x) => x.id === id).length, 1);
  assert.ok(!(await get(a, url + "-weight")).entries.some((x) => x.id === id));
  assert.ok(!(await get(b, url)).items.some((x) => x.id === id));
  const remove = { owner: a.user.id, id, action: "remove" };
  await put4(b, url, { ...remove, owner: b.user.id }, 404, randomUUID());
  const k = randomUUID();
  await put4(a, url, remove, 200, k);
  await put4(a, url, remove, 200, k);
  await put4(a, url, op, 200, key);
  assert.ok(!(await get(a, url)).items.some((x) => x.id === id));
  const combined = { ...op, id: randomUUID(), weightKg: 78.45 };
  await put4(a, url, combined, 200, randomUUID());
  assert.ok(
    (await get(a, url + "-weight")).entries.some((x) => x.id === combined.id && x.weightKg === 78.45),
  );
});

test("progress: active schedule omits other accounts and private details", async () => {
  const plan = await create4([block4(catalog[0].id)]);
  await post(a, "/plans/" + plan.id + "/state", { action: "activate", version: 1 }, 200);
  const { plan: active } = await get(a, "/progress/schedule");
  assert.equal(active.id, plan.id);
  assert.deepEqual(active.workouts[0].weekdays, [1, 5]);
  assert.ok(!("exercises" in active.workouts[0]));
  assert.notEqual((await get(b, "/progress/schedule")).plan?.id, plan.id);
});
test("two SQLite clients: stale completion is archived after explicit reconciliation, remote stays immutable", async (t) => {
  const { DatabaseSync } = await import("node:sqlite");
  const { training, sqlite } = await import("../../frontend/src/utils/local.ts");
  const { bodyStore } = await import("../../frontend/src/utils/body.ts");
  function device() {
    const db = new DatabaseSync(":memory:");
    t.after(() => db.close());
    return training(
      sqlite({
        execSync: (q) => db.exec(q),
        getFirstSync: (q, ...args) => db.prepare(q).get(...args),
        getAllSync: (q, ...args) => db.prepare(q).all(...args),
        runSync: (q, ...args) => db.prepare(q).run(...args),
      }),
      a.user.id,
      randomUUID,
    );
  }
  const first = device(),
    second = device(),
    run = executionFixture();
  await pushRun(run);
  for (const d of [first, second]) {
    d.receive(run, 1);
    const row = done({ weightKg: d === first ? 20 : 40, repetitions: 8 });
    d.record({ ...run, ended: Date.now(), items: [{ ...run.items[0], sets: [row] }] });
  }
  await first.drain(run.id, (op, k) => put4(a, "/execution", op, 200, k));
  await assert.rejects(
    second.drain(run.id, async (op, k) => {
      await put4(a, "/execution", op, 409, k);
      throw { status: 409, message: "changed" };
    }),
  );
  const current = await get(a, "/workouts/" + run.id);
  second.resolve(current.execution, current.revision, second.get(run.id));
  assert.equal(second.archives()[0].run.items[0].sets[0].data.weightKg, 40);
  assert.equal(second.get(run.id).run.items[0].sets[0].data.weightKg, 20);
  assert.equal(second.get(run.id).pending.length, 0);
  assert.equal((await get(a, "/progress/history")).items.filter((x) => x.run.id === run.id).length, 1);
  const book = bodyStore(first, a.user.id, randomUUID);
  const id = randomUUID();
  book.record({
    id,
    action: "add",
    weightKg: 70,
    measurements: { armL: 30 },
    notes: null,
    measuredAt: new Date().toISOString(),
  });
  const send = (op, key) => put4(a, "/progress/body", op, 200, key);
  await assert.rejects(
    book.drain(async (op, k) => {
      await send(op, k);
      throw Error("lost");
    }),
    /lost/,
  );
  await book.drain(send);
  await book.pull(async () => (await get(a, "/progress/body")).items);
  assert.equal(book.read().rows.filter((x) => x.id === id).length, 1);
  book.record({ id, action: "remove" });
  await book.drain(send);
  assert.ok(!(await get(a, "/progress/body")).items.some((x) => x.id === id));
});

test("completed workout dates stay constrained alongside status", async () => {
  const result = await get(a, "/workouts?status=completed&from=2090-01-01T00:00:00Z&to=2090-01-02T00:00:00Z");
  assert.equal(result.page.total, 0);
});

import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { checkHomologation } from "../src/config/homologation.js";
test("homologation requires dedicated direct and pooled connections and an explicit choice for the AI", () => {
  const host = "ep-synthetic-test.region.aws.neon.tech";
  const url = new URL("postgresql://" + host + "/fitsphere_homologation?sslmode=require");
  url.username = "fitsphere_beta";
  url.password = randomUUID();
  const env = {
    NODE_ENV: "production",
    FIT_SPHERE_ENV: "homologation",
    HOMOLOGATION_DB_HOST: host,
    DIRECT_URL: url.href,
    DATABASE_URL: url.href.replace(host, host.replace(".", "-pooler.")),
  };
  checkHomologation(env);
  const key = { GEMINI_API_KEY: randomUUID() }, on = { ...key, HOMOLOGATION_AI: "true" };
  checkHomologation({ ...env, ...on });
  checkHomologation({ ...env, HOMOLOGATION_AI: "true" });
  for (const change of [
    { DATABASE_URL: env.DIRECT_URL },
    { DIRECT_URL: env.DATABASE_URL },
    { DIRECT_URL: "invalid" },
    { NODE_ENV: "test" },
    { FIT_SPHERE_ENV: "production" },
    { CORS_ORIGIN: "*" },
    key,
    { ...key, HOMOLOGATION_AI: "false" },
    { ...key, HOMOLOGATION_AI: "1" },
    { ...on, NUTRITION_AI_MODE: "mock" },
    { ...on, CORS_ORIGIN: "*" },
    { ...on, DATABASE_URL: env.DIRECT_URL },
    { NUTRITION_AI_MODE: "mock" },
    ...["require", "fitsphere_homologation", "fitsphere_beta", host].map((x) => ({
      DIRECT_URL: url.href.replace(x, "other"),
    })),
    { DATABASE_URL: env.DATABASE_URL + "&sslmode=disable" },
  ]) {
    assert.throws(() => checkHomologation({ ...env, ...change }), /Homologação bloqueada/);
  }
  // The whole configuration, as the server loads it. The key never shows, even when it is refused.
  const load = (extra) =>
    spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `const { env } = await import(${JSON.stringify(new URL("../src/config/env.js", import.meta.url).href)}); console.log(env.GEMINI_API_KEY ? "on" : "off");`,
      ],
      {
        cwd: tmpdir(),
        env: { SystemRoot: process.env.SystemRoot ?? "", ...env, JWT_SECRET: "x".repeat(40), ...extra },
        encoding: "utf8",
      },
    );
  for (const [extra, status, output] of [
    [{}, 0, "off"],
    [on, 0, "on"],
    [{ HOMOLOGATION_AI: "true" }, 0, "off"],
    [key, 1, ""],
  ]) {
    const result = load(extra);
    assert.equal(result.status, status, result.stderr);
    assert.ok(result.stdout.trim().endsWith(output));
    assert.ok(!(result.stdout + result.stderr).includes(key.GEMINI_API_KEY));
  }
});
test("ordinary service does not claim homologation", async () => {
  const response = await fetch(new URL("/health", base));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).environment, undefined);
});

test("account deletion needs the password, is all or nothing and leaves no rows", async () => {
  const tables = await prisma.$queryRaw`SELECT tablename FROM pg_tables WHERE schemaname='public'`;
  const count = async () => {
    const result = {};
    for (const { tablename } of tables)
      result[tablename] = (await db.client.query('SELECT count(*)::int AS n FROM "' + tablename + '"')).rows[0].n;
    return result;
  };
  const before = await count();
  const person = { name: "Cris", ...credentials("cris") };
  const c = await post(null, "/auth/register", person);
  const own = await post(c, "/exercises", { name: "Own" });
  const template = await post(c, "/templates", {
    name: "Own template",
    exercises: [{ exerciseId: own.id, sets: [{ repetitions: 8, weightKg: 20 }] }],
  });
  const w = await post(c, "/templates/" + template.id + "/sessions", {});
  await patch(c, "/workouts/" + w.id + "/exercises/" + w.exercises[0].id + "/sets/" + w.exercises[0].sets[0].id, {
    completed: true,
  });
  await post(c, "/workouts/" + w.id + "/finish", {}, 200);
  await post(
    c,
    "/plans",
    { ...planBase, workouts: [block4(own.id)] },
    201,
    randomUUID(),
  );
  await call(c, "PUT", "/exercises/" + own.id + "/favorite", undefined);
  const userId = c.user.id;
  await prisma.meal.create({ data: { userId, source: "TEXT", calories: 1, proteinGrams: 1, carbohydratesGrams: 1, fatGrams: 1 } });
  await prisma.favoriteMeal.create({ data: { id: randomUUID(), userId, name: "Vitamina" } });
  await prisma.waterEntry.create({ data: { id: randomUUID(), userId, ml: 200, consumedAt: new Date() } });
  await prisma.completeDay.create({ data: { userId, day: new Date("2026-05-19"), complete: true, decidedAt: new Date() } });
  await prisma.bodyWeightEntry.create({ data: { userId, weightKg: 70, measuredAt: new Date() } });
  await prisma.sleepEntry.create({
    data: { id: randomUUID(), userId, sleptAt: new Date(0), wokeAt: new Date(3600000), sleptOffset: 0, wokeOffset: 0 },
  });
  await prisma.checkIn.create({ data: { id: randomUUID(), userId, day: new Date("2026-06-10"), energy: 3 } });
  await put4(
    c,
    "/consents",
    { id: randomUUID(), owner: userId, purpose: "body", at: new Date().toISOString(), action: "accept", version: 1 },
    200,
    randomUUID(),
  );
  const block = await prisma.workoutTemplate.findFirst({ where: { userId, planId: { not: null } } });
  await prisma.loadAdjustment.create({
    data: {
      userId, planId: block.planId, templateId: block.id, exerciseId: own.id, basedOn: randomUUID(),
      kind: "up", rule: 3, before: { weightKg: 40 }, after: { weightKg: 42.5 },
    },
  });
  await prisma.dayChange.create({
    data: { userId, planId: block.planId, templateId: block.id, fromDay: 1, toDay: 2, opened: true, rule: 1 },
  });
  await prisma.calorieAdjustment.create({
    data: { id: randomUUID(), userId, intent: "gain", rule: 1, before: 2000, suggested: 2100, after: 2100 },
  });
  await prisma.pantryItem.create({ data: { id: randomUUID(), userId, state: "have", name: "Arroz", place: "cupboard", decidedAt: new Date() } });
  await prisma.recipe.create({ data: { id: randomUUID(), userId, rev: randomUUID(), name: "Bolo", servings: 1, ingredients: [] } });
  await prisma.menuItem.create({ data: { id: randomUUID(), userId, state: "planned", day: "2027-01-05", meal: "lunch", name: "Almoço fora", decidedAt: new Date() } });
  const full = await count();
  for (const table of [
    "users", "exercises", "workouts", "workout_exercises", "workout_sets", "workout_templates", "template_exercises",
    "training_plans", "exercise_favorites", "meals", "body_weight_entries", "auth_sessions", "refresh_tokens",
    "mutation_receipts", "consents", "favorite_meals", "water_entries", "sleep_entries", "check_ins",
    "load_adjustments", "day_changes", "complete_days", "calorie_adjustments", "pantry_items", "recipes", "menu_items",
  ])
    assert.ok(full[table] > before[table], table);

  const remove = (user, password, status) => post(user, "/auth/delete", { password }, status);
  await remove(null, person.password, 401);
  assert.equal((await remove(c, "wrong-password", 403)).error, "INVALID_PASSWORD");
  await post(c, "/auth/delete", { password: person.password, userId: b.user.id }, 400);
  // A link that cannot be removed makes the whole deletion fail.
  const foreign = await prisma.workout.create({
    data: { userId: b.user.id, name: "x", exercises: { create: { exerciseId: own.id, exerciseName: "x", order: 0 } } },
  });
  await remove(c, person.password, 409);
  await prisma.workout.delete({ where: { id: foreign.id } });
  assert.deepEqual(await count(), full);
  await get(c, "/auth/me");

  await remove(c, person.password, 204);
  assert.deepEqual(await count(), before);
  assert.equal((await get(c, "/auth/me", 401)).error, "ACCOUNT_DELETED");
  assert.equal((await remove(c, person.password, 401)).error, "ACCOUNT_DELETED");
  const { sid } = jwt.decode(c.accessToken);
  const old = (secret) => ({
    accessToken: jwt.sign({ sub: userId, sid }, secret, { issuer: "hipertrofia-app-api", expiresIn: -1 }),
  });
  assert.equal((await get(old(process.env.JWT_SECRET), "/auth/me", 401)).error, "ACCOUNT_DELETED");
  assert.equal((await get(old("another-secret".repeat(4)), "/auth/me", 401)).error, "UNAUTHORIZED");
  await get(b, "/auth/me");
  const again = await post(null, "/auth/register", person);
  assert.notEqual(again.user.id, userId);
  assert.equal((await get(again, "/workouts")).page.total, 0);
  for (let i = 0; i < 5; i++) await remove(again, "wrong-password", 403);
  await remove(again, person.password, 429);
  await get(again, "/auth/me");
});

const measure = (user) => ({
  action: "add",
  id: randomUUID(),
  owner: user.user.id,
  weightKg: 70,
  measurements: {},
  measuredAt: new Date().toISOString(),
  notes: null,
});
const decision = (user, action, extra = {}) => ({
  id: randomUUID(),
  owner: user.user.id,
  purpose: "body",
  at: new Date().toISOString(),
  action,
  ...(action === "accept" ? { version: 1 } : { erase: false }),
  ...extra,
});
const decide = (user, op, status = 200, key = randomUUID()) => put4(user, "/consents", op, status, key);
const bodies = async (user) => (await get(user, "/progress/body")).items.length;
test("meals are deleted only by their owner", async () => {
  const [mine] = (await get(a, mealDay)).meals;
  await del(b, "/nutrition/meals/" + mine.id, 404);
  await del(a, "/nutrition/meals/bad", 400);
  assert.equal((await get(a, mealDay)).meals.length, 1);
  await del(a, "/nutrition/meals/" + mine.id);
  await del(a, "/nutrition/meals/" + mine.id, 404);
  const { meals, summary } = await get(a, mealDay);
  assert.ok(!meals.length && summary.calories === 0);
});
const meal8 = (user, extra = {}) => ({
  action: "add",
  id: randomUUID(),
  owner: user.user.id,
  consumedAt: "2026-05-19T12:00:00.000Z",
  name: "Pão com ovo",
  kind: "breakfast",
  portion: "1 unidade",
  calories: 250.55,
  proteinGrams: null,
  carbohydratesGrams: null,
  fatGrams: 0,
  ...extra,
});
const write8 = (user, op, status = 200, key = randomUUID()) => put4(user, "/nutrition/diary", op, status, key);
const diary8 = (user) =>
  get(user, "/nutrition/diary?from=2026-05-19T00:00:00.000Z&to=2026-05-20T00:00:00.000Z");
test("diary: the migration keeps meals saved by earlier versions", async () => {
  // A fresh HTTP instance, as in the plans suite. The real 300/minute limiter stays enabled.
  await new Promise((resolve) => server.close(resolve));
  server = (await import("../src/app.js?diary")).default.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api/v1";
  const old = await prisma.meal.findUniqueOrThrow({ where: { id: db.ids[7] } });
  assert.deepEqual(
    [old.source, Number(old.calories), Number(old.fatGrams), old.kind, old.portion, old.editedAt],
    ["IMAGE", 520.5, 0, null, null, null],
  );
});
test("diary: manual meals keep missing values, replay safely and stay isolated", async () => {
  const op = meal8(a),
    key = randomUUID();
  await put4(null, "/nutrition/diary", op, 401, key);
  assert.deepEqual(await write8(a, op, 200, key), { id: op.id, action: "add" });
  assert.deepEqual(await write8(a, op, 200, key), { id: op.id, action: "add" });
  const { meals, analysis } = await diary8(a);
  assert.equal(analysis, false);
  const { action, owner, ...row } = op;
  assert.deepEqual(meals, [{ ...row, source: "MANUAL", edited: false }]);
  assert.equal((await diary8(b)).meals.length, 0);

  await write8(b, op, 403);
  await write8(b, meal8(b, { id: op.id }), 409);
  await write8(b, { action: "edit", at: new Date().toISOString(), ...without(meal8(b, { id: op.id, name: "x" })) });
  await write8(b, { action: "remove", id: op.id, owner: b.user.id });
  assert.equal((await diary8(a)).meals[0].name, "Pão com ovo");

  for (const bad of [
    { name: " " },
    { kind: "brunch" },
    { portion: "" },
    { calories: -1 },
    { calories: 20001 },
    { fatGrams: 1.234 },
    { proteinGrams: "10" },
    { consumedAt: new Date(Date.now() + 2 * 86400000).toISOString() },
    { source: "OTHER" },
    { userId: b.user.id },
  ])
    await write8(a, meal8(a, bad), 400);
  await put4(a, "/nutrition/diary", meal8(a), 400);
  for (const query of ["", "?from=2026-05-19T00:00:00.000Z", "?from=2026-01-01T00:00:00.000Z&to=2026-12-01T00:00:00.000Z"])
    await get(a, "/nutrition/diary" + query, 400);
});
function without({ action, ...rest }) {
  return rest;
}
test("diary: values from the food table keep their origin and open in installed versions", async () => {
  const at = "2026-05-21T12:00:00.000Z";
  const day = async () =>
    (await get(a, "/nutrition/diary?from=2026-05-21T00:00:00.000Z&to=2026-05-22T00:00:00.000Z")).meals;
  const op = meal8(a, { source: "TACO", consumedAt: at });
  await write8(a, op);
  assert.equal((await day())[0].source, "TACO");
  const { action, source, ...rest } = op;
  const fix = (extra, status) =>
    write8(a, { ...rest, action: "edit", at: new Date().toISOString(), ...extra }, status);
  await fix({ name: "Outro nome" });
  assert.deepEqual([(await day())[0].source, (await day())[0].name], ["TACO", "Outro nome"]);
  await fix({ source: "OTHER" }, 400);
  await fix({ source: "MANUAL" });
  assert.equal((await day())[0].source, "MANUAL");
  await fix({ source: "TACO" });
  assert.equal((await get(a, "/nutrition/history?date=2026-05-21")).meals[0].source, "TEXT");
  await write8(a, { action: "remove", id: op.id, owner: a.user.id });
});
test("barcode: only the number leaves, answers are cached and bad data never becomes a value", async (t) => {
  const { env } = await import("../src/config/env.js");
  const { lookup, productOf, storeCode, validBarcode } = await import("../src/controllers/barcode.js");
  for (const ok of ["7891000100103", "3017624010701", "96385074", "036000291452"]) assert.ok(validBarcode(ok), ok);
  for (const bad of ["7891000100104", "789100010010", "", "abc", "../../etc", "7891000100103 "]) assert.ok(!validBarcode(bad), bad);
  assert.ok(storeCode("2000000000008") && storeCode("200000000004") && storeCode("20000004"));
  assert.ok(!storeCode("7891000100103") && !storeCode("036000291452"));

  const url = "/nutrition/barcode/7891000100103",
    real = globalThis.fetch,
    asked = [];
  let answer = () => Response.json({ product: { product_name: "Leite condensado", brands: "Moça, Nestlé", product_quantity_unit: "g", serving_quantity: "20", nutriments: { "energy-kcal_100g": 325, proteins_100g: 7, carbohydrates_100g: 55.04, fat_100g: 800 } } });
  globalThis.fetch = (target, options) => {
    if (!String(target).startsWith("https://world.openfoodfacts.org/")) return real(target, options);
    asked.push([String(target), options]);
    return Promise.resolve().then(answer);
  };
  t.after(() => {
    globalThis.fetch = real;
    env.FOOD_DATA_CONTACT = "";
  });
  await get(null, url, 401);
  // Without a contact the lookup stays off and the app is told so.
  assert.deepEqual(await get(a, url), { status: "unavailable" });
  assert.equal((await diary8(a)).barcode, false);
  assert.equal(asked.length, 0);
  env.FOOD_DATA_CONTACT = "contato@example.org";
  assert.equal((await diary8(a)).barcode, true);
  await get(a, "/nutrition/barcode/7891000100104", 400);
  const found = {
    status: "found",
    product: { code: "7891000100103", name: "Leite condensado, Moça", unit: "g", serving: 20, calories: 325, proteinGrams: 7, carbohydratesGrams: 55, fatGrams: null },
  };
  assert.deepEqual(await Promise.all([get(a, url), get(b, url)]), [found, found]);
  assert.equal(asked.length, 1, "one request for everybody");
  const [target, options] = asked[0];
  assert.ok(target.includes("/7891000100103?fields="));
  assert.deepEqual(Object.keys(options.headers).sort(), ["Accept", "User-Agent"]);
  assert.ok(!JSON.stringify(asked).includes(a.user.id) && !JSON.stringify(asked).includes(a.user.email));

  answer = () => Response.json({ result: { id: "product_not_found" } }, { status: 404 });
  assert.deepEqual(await lookup("3017624010701"), { status: "not_found" });
  assert.deepEqual(await lookup("3017624010701"), { status: "not_found" });
  assert.equal(asked.length, 2);
  assert.deepEqual(await lookup("2000000000008"), { status: "store" });
  // A failure is not remembered.
  for (const failure of [() => new Response("x", { status: 503 }), () => new Response("<html>", { status: 404 }), () => { throw Error("offline"); }]) {
    answer = failure;
    assert.deepEqual(await lookup("96385074"), { status: "unavailable" });
  }
  assert.equal(asked.length, 5);
  while (asked.length < 12) await lookup("96385074");
  assert.deepEqual(await lookup("96385074"), { status: "busy" });
  assert.equal(asked.length, 12, "stays below the limit of the service");
  assert.deepEqual(await get(a, url), found, "cached answers continue");

  const empty = productOf("96385074", { product_name: " <b>\u0000 ", serving_quantity: "x", nutriments: { proteins_100g: "7", fat_100g: -1 } });
  assert.deepEqual(empty, { code: "96385074", name: "b", unit: "g", serving: null, calories: null, proteinGrams: null, carbohydratesGrams: null, fatGrams: null });
  assert.equal(productOf("96385074", { product_quantity_unit: "ml" }).unit, "ml");
  assert.equal(productOf("96385074", {}).name, "Produto 96385074");

  const at = "2026-05-22T12:00:00.000Z";
  for (const source of ["OPEN_FOOD_FACTS", "MIXED"]) {
    const op = meal8(a, { source, consumedAt: at });
    await write8(a, op);
    const { meals } = await get(a, "/nutrition/diary?from=2026-05-22T00:00:00.000Z&to=2026-05-23T00:00:00.000Z");
    assert.equal(meals[0].source, source);
    assert.equal((await get(a, "/nutrition/history?date=2026-05-22")).meals[0].source, "TEXT");
    await write8(a, { action: "remove", id: op.id, owner: a.user.id });
  }
});
test("diary: installed versions still open the day and see what is missing", async () => {
  const day = await get(a, "/nutrition/history?date=2026-05-19");
  const [row] = day.meals;
  assert.equal(row.source, "TEXT");
  assert.equal(row.description, "(Não informado: proteína, carboidratos) Pão com ovo");
  for (const key of ["calories", "proteinGrams", "carbohydratesGrams", "fatGrams"])
    assert.equal(typeof row[key], "number");
  assert.deepEqual(day.summary, {
    mealCount: 1, calories: 250.55, proteinGrams: 0, carbohydratesGrams: 0, fatGrams: 0,
  });
});
test("diary: the latest correction prevails and a deleted meal does not return", async () => {
  const [{ id }] = (await diary8(a)).meals;
  const fix = (name, at) => write8(a, { ...meal8(a, { id, name }), action: "edit", at });
  const now = Date.now(),
    time = (ms) => new Date(now + ms).toISOString();
  await fix("Correção recente", time(-1000));
  await fix("Correção atrasada", time(-60000));
  let [row] = (await diary8(a)).meals;
  assert.deepEqual([row.name, row.edited, row.source], ["Correção recente", true, "MANUAL"]);
  // A clock in the future cannot lock the meal against later corrections.
  await fix("Relógio adiantado", time(3600000));
  await fix("Depois", new Date().toISOString());
  [row] = (await diary8(a)).meals;
  assert.equal(row.name, "Depois");
  await write8(a, { action: "remove", id, owner: a.user.id });
  await write8(a, { action: "remove", id, owner: a.user.id });
  await fix("Volta", new Date().toISOString());
  assert.equal((await diary8(a)).meals.length, 0);
});
test("diary: favorites are separate from the meal and from other accounts", async () => {
  const { consumedAt, ...op } = meal8(a, { action: "favorite" });
  await write8(a, op);
  await write8(a, { ...op, id: randomUUID(), consumedAt }, 400);
  await write8(b, { action: "unfavorite", id: op.id, owner: b.user.id });
  const { action, owner, ...row } = op;
  assert.deepEqual((await diary8(a)).favorites, [row]);
  assert.equal((await diary8(b)).favorites.length, 0);
  await write8(a, { action: "unfavorite", id: op.id, owner: a.user.id });
  assert.equal((await diary8(a)).favorites.length, 0);
});
test("diary: water is stored per account, replays safely and refuses invalid volumes", async () => {
  const op = { action: "drink", id: randomUUID(), owner: a.user.id, consumedAt: "2026-05-19T13:00:00.000Z", ml: 250 };
  const key = randomUUID();
  await write8(a, op, 200, key);
  await write8(a, op, 200, key);
  assert.deepEqual((await diary8(a)).water, [{ id: op.id, ml: 250, consumedAt: op.consumedAt }]);
  assert.equal((await diary8(b)).water.length, 0);
  await write8(b, { action: "undrink", id: op.id, owner: b.user.id });
  assert.equal((await diary8(a)).water.length, 1);
  for (const ml of [0, -1, 1.5, 10001, null, "200"]) await write8(a, { ...op, id: randomUUID(), ml }, 400);
  await write8(a, { action: "undrink", id: op.id, owner: a.user.id });
  await write8(a, { action: "undrink", id: op.id, owner: a.user.id });
  assert.equal((await diary8(a)).water.length, 0);
  await write8(a, { ...op, id: randomUUID() });
});
test("diary: goals are optional, never suggested, isolated and the latest prevails", async () => {
  const none = { calories: null, proteinGrams: null, carbohydratesGrams: null, fatGrams: null, water: null };
  assert.deepEqual((await diary8(a)).goals, none);
  const set = (goals, at = new Date().toISOString(), status) =>
    write8(a, { action: "goals", id: randomUUID(), owner: a.user.id, at, ...none, ...goals }, status);
  await set({ calories: 2000, proteinGrams: 120.5, water: 1800 });
  const saved = { ...none, calories: 2000, proteinGrams: 120.5, water: 1800 };
  assert.deepEqual((await diary8(a)).goals, saved);
  assert.deepEqual((await diary8(b)).goals, none);
  await set({ calories: 1 }, new Date(Date.now() - 60000).toISOString());
  assert.deepEqual((await diary8(a)).goals, saved);
  // Installed versions read the goals from the account.
  assert.equal((await get(a, "/auth/me")).user.calorieGoal, 2000);
  for (const bad of [{ calories: 0 }, { calories: 1.5 }, { water: -1 }, { water: 20001 }, { fatGrams: 1.234 }, { fiber: 1 }])
    await set(bad, undefined, 400);
  await set({});
  assert.deepEqual((await diary8(a)).goals, none);
});
test("diary: a day is complete only when marked, replays safely, stays isolated and the latest decision prevails", async () => {
  const day = "2026-05-19";
  const op = (user, extra) => ({ action: "day", id: randomUUID(), owner: user.user.id, day, complete: true, at: new Date().toISOString(), ...extra });
  const marked = async (user) => (await diary8(user)).completeDays;
  assert.deepEqual(await marked(a), []);
  const first = op(a),
    key = randomUUID();
  await put4(null, "/nutrition/diary", first, 401, key);
  assert.deepEqual(await write8(a, first, 200, key), { id: first.id, action: "day" });
  await write8(a, first, 200, key);
  assert.deepEqual([await marked(a), await marked(b)], [[day], []]);
  await write8(b, op(a), 403);
  await write8(b, op(b, { complete: false }));
  assert.deepEqual([await marked(a), await marked(b)], [[day], []]);
  // A late decision from another device loses, in both directions.
  const early = new Date(Date.now() - 60000).toISOString();
  await write8(a, op(a, { complete: false, at: early }));
  assert.deepEqual(await marked(a), [day]);
  await write8(a, op(a, { complete: false }));
  await write8(a, op(a, { at: early }));
  assert.deepEqual(await marked(a), []);
  // A fast clock does not win forever.
  await write8(a, op(a, { at: new Date(Date.now() + 86400000).toISOString() }));
  await new Promise((r) => setTimeout(r, 5));
  await write8(a, op(a, { complete: false }));
  assert.deepEqual(await marked(a), []);
  await write8(a, op(a));
  assert.equal(await prisma.completeDay.count({ where: { userId: a.user.id } }), 1);
  for (const bad of [
    { day: "2026-02-31" },
    { day: "2026-05-19T00:00:00.000Z" },
    { day: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10) },
    { complete: null },
    { complete: "true" },
    { at: undefined },
    { calories: 1 },
  ])
    await write8(a, op(a, bad), 400);
  // Installed versions read the same answer and ignore the new fields.
  const answer = await diary8(a);
  assert.ok(answer.meals && answer.favorites && answer.water && answer.goals && "goalsAt" in answer);
});
test("diary: words to avoid replay safely, stay isolated, leave no copy and the latest decision prevails", async () => {
  const op = (user, words, extra) => ({
    action: "avoid", id: randomUUID(), owner: user.user.id, salt: randomUUID(), at: new Date().toISOString(), words, ...extra,
  });
  const avoid = async (user) => (await diary8(user)).avoid;
  assert.deepEqual(await avoid(a), []);
  const first = op(a, ["camarão", "leite"]),
    key = randomUUID();
  await put4(null, "/nutrition/diary", first, 401, key);
  await write8(a, first, 200, key);
  await write8(a, first, 200, key);
  assert.deepEqual([await avoid(a), await avoid(b)], [["camarão", "leite"], []]);
  await write8(b, op(a, []), 403);
  await write8(a, op(a, [], { at: new Date(Date.now() - 60000).toISOString() }));
  assert.deepEqual(await avoid(a), ["camarão", "leite"]);
  const receipt = await prisma.mutationReceipt.findUnique({ where: { userId_key: { userId: a.user.id, key } } });
  assert.ok(!/camar|leite/.test(JSON.stringify(receipt)) && !JSON.stringify(receipt).includes(first.salt));
  for (const [words, extra] of [
    [[" "]], [["x".repeat(41)]], [Array(31).fill("x")], ["leite"], [null], [[1]], [["ovo"], { salt: undefined }], [["ovo"], { reason: "x" }],
  ])
    await write8(a, op(a, words, extra), 400);
  await write8(b, op(b, ["ovo"]));
  await write8(b, op(b, []));
  assert.deepEqual([await avoid(a), await avoid(b)], [["camarão", "leite"], []]);
});
test("pantry: optional fields, safe replay, isolation, latest decision prevails and removed items keep no content", async () => {
  const path = "/nutrition/pantry",
    now = (ms = 0) => new Date(Date.now() + ms).toISOString();
  const item = (user, extra) => ({
    action: "put", id: randomUUID(), owner: user.user.id, salt: randomUUID(), at: now(), state: "have", name: "Arroz", place: "cupboard",
    amount: null, unit: null, labelDate: null, openedOn: null, note: null, foodId: null, ...extra,
  });
  const gone = (user, id, at = now()) => ({ action: "remove", id, owner: user.user.id, salt: randomUUID(), at });
  const write = (user, op, status = 200, key = randomUUID()) => put4(user, path, op, status, key);
  const read = async (user) => (await get(user, path)).items;
  await get(null, path, 401);
  await write(null, item(a), 401);
  assert.deepEqual(await read(a), []);

  const rice = item(a, { amount: 1500.5, unit: "g", labelDate: "2027-03", note: "Pacote azul" }),
    key = randomUUID();
  assert.deepEqual(await write(a, rice, 200, key), { id: rice.id, action: "put" });
  await write(a, rice, 200, key);
  const { action, owner, salt, ...saved } = rice;
  assert.deepEqual(await read(a), [saved]);
  const receipt = JSON.stringify(await prisma.mutationReceipt.findUnique({ where: { userId_key: { userId: a.user.id, key } } }));
  assert.ok(!/Arroz|azul/.test(receipt) && !receipt.includes(salt));

  // The same number in another account is another item, and nobody writes for someone else.
  await write(b, rice, 403);
  await write(b, item(b, { id: rice.id, name: "Feijão" }));
  await write(b, gone(b, rice.id));
  assert.deepEqual([await read(a), await read(b)], [[saved], []]);

  const early = now(-60000);
  await write(a, { ...rice, at: early, name: "Antigo" });
  await write(a, gone(a, rice.id, early));
  assert.deepEqual(await read(a), [saved]);
  // A fast clock does not win forever.
  await write(a, item(a, { ...saved, name: "Arroz integral", at: now(86400000) }));
  await new Promise((r) => setTimeout(r, 5));
  await write(a, item(a, { ...saved, at: now() }));
  assert.equal((await read(a))[0].name, "Arroz");

  // What ran out keeps only what is needed to add it again.
  const milk = item(a, { name: "Leite", place: "fridge", amount: 1, unit: "un", openedOn: "2027-01-02", note: "x", labelDate: "2027-01-05", foodId: 458 });
  await write(a, milk);
  await write(a, { ...milk, salt: randomUUID(), at: now(), state: "finished" });
  const ended = (await read(a)).find((x) => x.id === milk.id);
  assert.deepEqual(
    [ended.state, ended.name, ended.place, ended.foodId, ended.amount, ended.unit, ended.labelDate, ended.openedOn, ended.note],
    ["finished", "Leite", "fridge", 458, null, null, null, null, null],
  );
  await write(a, gone(a, milk.id));
  await write(a, { ...milk, salt: randomUUID(), at: early });
  assert.equal((await read(a)).length, 1);
  const row = await prisma.pantryItem.findUnique({ where: { userId_id: { userId: a.user.id, id: milk.id } } });
  assert.deepEqual([row.state, row.name, row.note, row.foodId], ["removed", null, null, null]);
  // A removal that arrives before the item also holds.
  const late = item(a, { at: early });
  await write(a, gone(a, late.id));
  await write(a, late);
  assert.equal((await read(a)).length, 1);

  for (const bad of [
    { name: " " }, { name: "x".repeat(61) }, { place: "garage" }, { amount: 0, unit: "g" }, { amount: 1.234, unit: "g" }, { amount: 100001, unit: "g" },
    { amount: 2 }, { unit: "g" }, { amount: 1, unit: "kg" }, { labelDate: "2027-13" }, { labelDate: "2027-02-30" }, { labelDate: "05/01/2027" },
    { openedOn: "2027-01" }, { note: "" }, { note: "x".repeat(201) }, { foodId: 1.5 }, { state: "removed" }, { salt: undefined }, { at: undefined }, { safe: true },
  ])
    await write(a, item(a, bad), 400);
  await write(a, rice, 400, "");

  // Full lists refuse new items, but still accept corrections and removals.
  const c = await account("pantry"),
    many = Array.from({ length: 500 }, () => ({ id: randomUUID(), userId: c.user.id, state: "have", name: "x", place: "fridge", decidedAt: new Date() }));
  await prisma.pantryItem.createMany({ data: many });
  await write(c, item(c), 409);
  await write(c, item(c, { id: many[0].id, at: now(1000) }));
  await write(c, gone(c, many[1].id, now(1000)));
  await write(c, item(c));
  // Only the latest 50 that ran out keep a name, and old removals are cleaned up.
  await prisma.pantryItem.updateMany({ where: { userId: c.user.id }, data: { state: "finished" } });
  await prisma.pantryItem.create({ data: { id: randomUUID(), userId: c.user.id, state: "removed", decidedAt: new Date(Date.now() - 181 * 86400000) } });
  await write(c, item(c, { state: "finished", name: "Café", at: now(1000) }));
  const last = await read(c);
  assert.ok(last.length === 50 && last.some((x) => x.name === "Café"));
  assert.equal(await prisma.pantryItem.count({ where: { userId: c.user.id, decidedAt: { lt: new Date(Date.now() - 180 * 86400000) } } }), 0);
  await prisma.user.delete({ where: { id: c.user.id } });
  assert.equal(await prisma.pantryItem.count({ where: { userId: c.user.id } }), 0);
});
test("shopping list: same item from buying to home, no package data before, own limit and separate export", async () => {
  const path = "/nutrition/pantry",
    c = await account("shopping"),
    now = (ms = 0) => new Date(Date.now() + ms).toISOString();
  const item = (extra) => ({
    action: "put", id: randomUUID(), owner: c.user.id, salt: randomUUID(), at: now(), state: "buy", name: "Arroz", place: null,
    amount: 1000, unit: "g", labelDate: null, openedOn: null, note: "tipo 1", foodId: null, ...extra,
  });
  const write = (op, status = 200) => put4(c, path, op, status, randomUUID());
  const read = async () => (await get(c, path)).items;
  const rice = item({ labelDate: "2027-03", openedOn: "2027-01-02" });
  await write(rice);
  const [bought] = await read();
  assert.deepEqual([bought.state, bought.place, bought.amount, bought.labelDate, bought.openedOn, bought.note], ["buy", null, 1000, null, null, "tipo 1"]);
  await write({ ...rice, state: "cart", at: now() });
  assert.equal((await read())[0].state, "cart");
  for (const state of ["have", "finished"]) await write({ ...rice, state, at: now() }, 400);
  let data = await get(c, "/auth/export");
  assert.deepEqual([data.listaDeCompras.map((x) => x.name), data.itensEmCasa], [["Arroz"], []]);
  // Stored once, even if the answer is lost and the request is sent again with another key.
  const home = { ...rice, state: "have", place: "cupboard", at: now(), labelDate: "2027-03" };
  await write(home);
  await write(home);
  // A late change from the shopping device does not take it out of home.
  await write({ ...rice, state: "cart", at: now(-60000) });
  assert.deepEqual((await read()).map((x) => [x.state, x.place, x.labelDate]), [["have", "cupboard", "2027-03"]]);
  data = await get(c, "/auth/export");
  assert.deepEqual([data.listaDeCompras, data.itensEmCasa.map((x) => x.name)], [[], ["Arroz"]]);

  // Each list has its own limit, and moving between "buy" and "cart" needs no room.
  const many = Array.from({ length: 500 }, () => ({ id: randomUUID(), userId: c.user.id, state: "buy", name: "x", decidedAt: new Date() }));
  await prisma.pantryItem.createMany({ data: many });
  await write(item(), 409);
  await write(item({ state: "cart" }), 409);
  await write(item({ id: many[0].id, state: "cart", at: now(1000) }));
  await write(item({ state: "have", place: "fridge" }));
  assert.ok(!(await get(a, path)).items.some((x) => x.name === "x"));
  await prisma.user.delete({ where: { id: c.user.id } });
  assert.equal(await prisma.pantryItem.count({ where: { userId: c.user.id } }), 0);
});
test("recipes: safe replay, isolation, a version from another device is never replaced, limits and erasure", async () => {
  const path = "/nutrition/recipes",
    c = await account("recipes");
  const part = (extra) => ({ name: "Arroz", amount: 200, unit: "g", grams: null, foodId: 3, count: "yes", ...extra });
  const recipe = (extra) => ({
    action: "put", id: randomUUID(), owner: c.user.id, from: [], rev: randomUUID(), name: "Arroz de forno", servings: 4,
    minutes: 40, method: "Misture.\nAsse.", readyGrams: 850.5, ingredients: [part(), part({ name: "Ovos", amount: 2, unit: "un", grams: 100.5, foodId: null })], ...extra,
  });
  const write = (op, status = 200, key = randomUUID(), user = c) => put4(user, path, op, status, key);
  const read = async (user = c) => (await get(user, path)).items;
  await get(null, path, 401);
  await write(recipe(), 401, randomUUID(), null);
  const one = recipe(),
    key = randomUUID();
  await write(one, 200, key);
  assert.deepEqual(await write(one, 200, key), { id: one.id, action: "put" });
  const { action, owner, from, ...saved } = one;
  assert.deepEqual(await read(), [saved]);
  // Nobody writes for someone else, and the same number in another account is another recipe.
  await write(one, 403, randomUUID(), b);
  await write({ ...one, owner: b.user.id, name: "Outra" }, 200, randomUUID(), b);
  assert.deepEqual([(await read()).map((x) => x.name), (await read(b)).map((x) => x.name)], [["Arroz de forno"], ["Outra"]]);

  const two = { ...one, from: [one.rev], rev: randomUUID(), name: "Segunda", readyGrams: null, minutes: null, method: null };
  assert.deepEqual(await write(two), { id: one.id, action: "put" });
  // The answer was lost and the person edited again before knowing: both versions are known to this device.
  const three = { ...two, from: [one.rev, two.rev], rev: randomUUID(), name: "Terceira" };
  await write(three);
  // Another device still had the first one.
  const conflict = (act) => ({ id: one.id, action: act, conflict: true });
  assert.deepEqual(await write({ ...one, from: [one.rev], rev: randomUUID(), name: "De outro aparelho" }), conflict("put"));
  assert.deepEqual(await write({ ...one, from: [], rev: randomUUID() }), conflict("put"));
  const drop = (known) => ({ action: "remove", id: one.id, owner: c.user.id, from: known });
  assert.deepEqual(await write(drop([one.rev])), conflict("remove"));
  assert.equal((await read())[0].name, "Terceira");
  const file = await get(c, "/auth/export");
  assert.deepEqual([file.receitas.length, file.receitas[0].name, file.receitas[0].ingredients.length], [1, "Terceira", 2]);
  await write(drop([three.rev]));
  await write(drop([three.rev]));
  assert.equal((await prisma.recipe.count({ where: { userId: c.user.id } })), 0);
  // An edit made without knowing of the removal keeps the text.
  await write({ ...three, from: [three.rev], rev: randomUUID() });
  assert.equal((await read()).length, 1);

  for (const bad of [
    { name: " " }, { name: "x".repeat(81) }, { servings: 0 }, { servings: 1.5 }, { servings: 51 }, { minutes: 0 }, { method: "" }, { method: "x".repeat(4001) },
    { readyGrams: 0 }, { ingredients: [] }, { ingredients: Array(31).fill(part()) }, { rev: undefined }, { from: undefined }, { extra: 1 },
    ...[{ name: "" }, { amount: 2, unit: null }, { amount: null }, { unit: "kg" }, { grams: 200 }, { amount: 1.234 }, { foodId: 1.5 }, { count: "maybe" }, { x: 1 }]
      .map((x) => ({ ingredients: [part(x)] })),
  ])
    await write(recipe(bad), 400);
  await write(recipe(), 400, "");

  const many = Array.from({ length: 249 }, () => ({ id: randomUUID(), userId: c.user.id, rev: randomUUID(), name: "x", servings: 1, ingredients: [] }));
  await prisma.recipe.createMany({ data: many });
  await write(recipe(), 409);
  await write(recipe({ id: many[0].id, from: [many[0].rev] }));
  await prisma.user.delete({ where: { id: c.user.id } });
  assert.equal(await prisma.recipe.count({ where: { userId: c.user.id } }), 0);
  await write({ action: "remove", id: one.id, owner: b.user.id, from: [one.rev] }, 200, randomUUID(), b);
});
test("menu: safe replay, isolation, latest decision prevails, old weeks are erased and removed meals keep no content", async () => {
  await restart("menu");
  const path = "/nutrition/menu",
    c = await account("menu"),
    now = (ms = 0) => new Date(Date.now() + ms).toISOString(),
    day = (n = 0) => now(n * 86400000).slice(0, 10);
  const values = { portion: "1 prato", calories: 500.5, proteinGrams: null, carbohydratesGrams: 60, fatGrams: 0 };
  const meal = (extra) => ({
    action: "put", id: randomUUID(), owner: c.user.id, salt: randomUUID(), at: now(), state: "planned", day: day(), meal: "lunch",
    name: "Almoço fora", recipeId: null, portions: null, cook: null, dish: null, ...extra,
  });
  const gone = (id, at = now()) => ({ action: "remove", id, owner: c.user.id, salt: randomUUID(), at });
  const write = (op, status = 200, key = randomUUID(), user = c) => put4(user, path, op, status, key);
  const read = async (user = c) => (await get(user, path)).items;
  const wait = () => new Promise((r) => setTimeout(r, 5));
  await get(null, path, 401);
  await write(meal(), 401, randomUUID(), null);
  assert.deepEqual(await read(), []);

  const one = meal(),
    key = randomUUID();
  assert.deepEqual(await write(one, 200, key), { id: one.id, action: "put" });
  await write(one, 200, key);
  const plain = ({ action, owner, salt, ...x }) => x;
  assert.deepEqual(await read(), [plain(one)]);
  const receipt = JSON.stringify(await prisma.mutationReceipt.findUnique({ where: { userId_key: { userId: c.user.id, key } } }));
  assert.ok(!/Almo/.test(receipt) && !receipt.includes(one.salt));
  // Nobody writes for someone else, and the same number in another account is another meal.
  await write(one, 403, randomUUID(), b);
  await write({ ...one, owner: b.user.id, name: "Outra" }, 200, randomUUID(), b);
  await write({ ...gone(one.id), owner: b.user.id }, 200, randomUUID(), b);
  assert.deepEqual([(await read()).length, await read(b)], [1, []]);

  await write({ ...one, at: now(-60000), name: "Antigo" });
  await write(gone(one.id, now(-60000)));
  assert.equal((await read())[0].name, "Almoço fora");
  await wait();
  const recipe = { ...one, at: now(), salt: randomUUID(), name: "Bolo", recipeId: randomUUID(), portions: 1.5, cook: 0, state: "eaten" };
  await write(recipe);
  assert.deepEqual(await read(), [plain(recipe)]);
  await wait();
  const dish = { ...one, at: now(), salt: randomUUID(), name: "Prato", dish: values };
  await write(dish);
  assert.deepEqual(await read(), [plain(dish)]);
  assert.deepEqual((await get(c, "/auth/export")).semanaPlanejada.map((x) => [x.name, x.dish]), [["Prato", values]]);
  await wait();
  await write(gone(one.id));
  await write({ ...one, salt: randomUUID() });
  assert.deepEqual(await read(), []);
  const row = await prisma.menuItem.findUnique({ where: { userId_id: { userId: c.user.id, id: one.id } } });
  assert.deepEqual([row.state, row.name, row.day, row.dish, row.recipeId], ["removed", null, null, null, null]);

  for (const bad of [
    { name: " " }, { name: "x".repeat(2001) }, { day: "2027-02-30" }, { meal: "brunch" }, { state: "removed" }, { portions: 1 }, { cook: 1 },
    { recipeId: randomUUID() }, { recipeId: randomUUID(), portions: 0, cook: 1 }, { recipeId: randomUUID(), portions: 1, cook: 51 },
    { recipeId: randomUUID(), portions: 1, cook: -1 }, { recipeId: randomUUID(), portions: 1, cook: 1, dish: values }, { dish: { ...values, calories: -1 } },
    { dish: { portion: null } }, { dish: { ...values, x: 1 } }, { salt: undefined }, { at: undefined }, { extra: 1 },
  ])
    await write(meal(bad), 400);
  await write(meal(), 400, "");

  // A plan is not a history: weeks older than 60 days are accepted from a late device and not kept.
  await write(meal({ day: day(-61) }));
  await write(meal({ day: day(-59), name: "Recente" }));
  await write(meal({ day: day(28), name: "Depois" }));
  await prisma.menuItem.create({ data: { id: randomUUID(), userId: c.user.id, state: "removed", decidedAt: new Date(Date.now() - 181 * 86400000) } });
  await write(meal({ day: day(1), name: "Amanhã" }));
  assert.deepEqual((await read()).map((x) => x.name), ["Recente", "Amanhã", "Depois"]);
  assert.equal(await prisma.menuItem.count({ where: { userId: c.user.id } }), 4);

  const many = Array.from({ length: 997 }, () => ({ id: randomUUID(), userId: c.user.id, state: "planned", day: day(), meal: "lunch", name: "x", decidedAt: new Date() }));
  await prisma.menuItem.createMany({ data: many });
  await write(meal(), 409);
  await write(meal({ id: many[0].id, at: now(1000) }));
  await prisma.user.delete({ where: { id: c.user.id } });
  assert.equal(await prisma.menuItem.count({ where: { userId: c.user.id } }), 0);
});
test("calorie adjustment: off by default, own authorization, confirmation, undo, erasure and isolation", async () => {
  const { env } = await import("../src/config/env.js"),
    { limits } = await import("../src/nutrition/adjust.js");
  await restart("adjustment");
  const c = await account("caio"),
    d = await account("dora");
  const path = "/nutrition/adjustment",
    read = (user, query = "&intent=maintain") => get(user, path + "?offset=180" + query),
    put = (user, op, status = 200, key = randomUUID()) => put4(user, path, op, status, key),
    shown = async (user) => (await diary8(user)).adjust,
    goal = async (user) => (await diary8(user)).goals.calories;
  const purpose = { purpose: "calories" };
  // Two weeks that end yesterday in the same time zone used in the requests.
  const local = (n) => new Date(Date.now() - 180 * 60000 - n * 86400000).toISOString().slice(0, 10),
    noon = (n) => new Date(local(n) + "T15:00:00.000Z");
  for (const user of [c, d]) {
    const userId = user.user.id;
    await prisma.user.update({ where: { id: userId }, data: { calorieGoal: 2000, proteinGoalG: 90 } });
    for (let n = 1; n <= 10; n++) {
      await prisma.meal.create({ data: { userId, source: "MANUAL", description: "x", calories: 1950, consumedAt: noon(n) } });
      await prisma.completeDay.create({ data: { userId, day: new Date(local(n)), complete: true, decidedAt: noon(n) } });
    }
    for (const [n, weightKg] of [[13, 80], [11, 80], [9, 80], [6, 79.6], [4, 79.6], [2, 79.6]])
      await prisma.bodyWeightEntry.create({ data: { userId, weightKg, measuredAt: noon(n) } });
  }
  const accept = (user, extra = {}) => ({
    action: "accept", id: randomUUID(), owner: user.user.id, salt: randomUUID(),
    intent: "maintain", offset: 180, before: 2000, suggested: 2100, calories: 2100, ...extra,
  });
  const undo = (user, id) => ({ action: "undo", id, owner: user.user.id, salt: randomUUID() });
  await get(null, path + "?offset=180", 401);
  assert.equal(await shown(c), false);
  const off = await read(c);
  assert.deepEqual([off.status, off.review], ["unavailable", null]);
  await put(c, accept(c), 409);
  try {
    env.CALORIE_SUGGESTIONS = true;
    // The switch alone is not enough: the lowest goal is still empty.
    assert.deepEqual([await shown(c), (await diary8(c)).lowGoal, (await read(c)).status], [false, null, "unavailable"]);
    await put(c, accept(c), 409);
    limits.lowGoal = 1000;
    assert.deepEqual([await shown(c), (await diary8(c)).lowGoal], [true, 1000]);
    const before = await read(c);
    assert.deepEqual([before.status, before.consented, before.review], ["consent", false, null]);
    assert.equal((await put(c, accept(c), 403)).error, "CONSENT_REQUIRED");
    await decide(c, decision(c, "accept", purpose));
    assert.equal((await read(c, "")).review, null);
    await get(c, path + "?offset=9999", 400);
    await get(c, path + "?offset=180&intent=fast", 400);

    const { review } = await read(c);
    assert.deepEqual([review.kind, review.rate, review.days, review.weighings], ["up", -0.5, 10, [3, 3]]);
    assert.deepEqual([review.goal, review.suggested, review.alert], [2000, 2100, false]);
    for (const [extra, status] of [
      [{ calories: 1900 }, 400], [{ calories: 2000 }, 400], [{ calories: 2151 }, 400], [{ salt: undefined }, 400],
      [{ suggested: 2150 }, 409], [{ before: 1990 }, 409], [{ intent: "lose" }, 409], [{ owner: d.user.id }, 403],
    ])
      await put(c, accept(c, extra), status);
    await put4(c, path, accept(c), 400);
    assert.equal(await goal(c), 2000);

    // A goal that is now below the limit cannot be adjusted, whatever the app had on screen.
    limits.lowGoal = 2001;
    const low = (await read(c)).review;
    assert.deepEqual([low.kind, low.suggested], ["low", null]);
    await put(c, accept(c), 409);
    limits.lowGoal = 1000;

    // A lost reply sent again changes the goal once.
    const op = accept(c, { calories: 2080 }),
      key = randomUUID();
    await put(c, op, 200, key);
    await put(c, op, 200, key);
    await put(c, accept(c), 409);
    assert.deepEqual([await goal(c), await goal(d)], [2080, 2000]);
    const saved = await read(c);
    assert.deepEqual([saved.history.length, saved.undo, saved.review.kind], [1, op.id, "waiting"]);
    assert.ok(!("userId" in saved.history[0]));
    const receipt = await prisma.mutationReceipt.findUnique({ where: { userId_key: { userId: c.user.id, key } } });
    assert.ok(!/2080|maintain/.test(JSON.stringify(receipt.ack)) && !JSON.stringify(receipt).includes(op.salt));
    const file = await get(c, "/auth/export");
    assert.equal(file.ajustesDeCalorias[0].after, 2080);
    assert.match(file.autorizacoes.find((x) => x.purpose === "calories").text, /18 anos/);

    await put(d, undo(d, op.id), 409);
    await put(c, undo(c, op.id));
    await put(c, undo(c, op.id), 409);
    assert.equal(await goal(c), 2000);
    const { proteinGoalG } = await prisma.user.findUnique({ where: { id: c.user.id } });
    assert.equal(Number(proteinGoalG), 90);

    // A goal typed after the adjustment is never replaced by the undo.
    await decide(d, decision(d, "accept", purpose));
    const other = accept(d);
    await put(d, other);
    await prisma.user.update({ where: { id: d.user.id }, data: { calorieGoal: 2300 } });
    assert.equal((await read(d)).undo, null);
    await put(d, undo(d, other.id), 409);
    assert.equal(await goal(d), 2300);

    // Without the authorization of the measurements the weight is not used.
    await decide(d, decision(d, "accept"));
    await decide(d, decision(d, "revoke"));
    const body = await read(d);
    assert.deepEqual([body.status, body.review], ["body", null]);

    await decide(c, decision(c, "revoke", { ...purpose, erase: true }));
    const left = await read(c);
    assert.deepEqual([left.status, left.history, left.review], ["consent", [], null]);
    assert.equal((await read(d)).history.length, 1);
    assert.equal(await prisma.bodyWeightEntry.count({ where: { userId: c.user.id } }), 6);
  } finally {
    limits.lowGoal = null;
    env.CALORIE_SUGGESTIONS = false;
  }
  // Off, only who has something to withdraw or erase still sees it.
  assert.deepEqual([await shown(c), await shown(d)], [false, true]);
  await decide(d, decision(d, "revoke", { ...purpose, erase: true }));
  assert.equal(await shown(d), false);
});
test("consents: texts shown match the archive", async () => {
  const { consentTexts } = await import("../src/consents/texts.js");
  const { consents } = await import("../../frontend/src/utils/consents.ts");
  assert.deepEqual(Object.keys(consents), Object.keys(consentTexts));
  for (const [purpose, { version, text }] of Object.entries(consents)) {
    assert.equal(text, consentTexts[purpose][version]);
    assert.equal(version, Math.max(...Object.keys(consentTexts[purpose])));
  }
});
test("consents: proof, replay, withdrawal, erasure, order of decisions and isolation", async () => {
  // Fresh HTTP instance, as in the plans suite. The real 300/minute limiter stays enabled.
  await new Promise((resolve) => server.close(resolve));
  server = (await import("../src/app.js?consents")).default.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api/v1";
  const kept = await bodies(b);
  const add = (user, status = 200) => put4(user, "/progress/body", measure(user), status, randomUUID());
  // Earlier apps keep working until the switch is turned on.
  await add(b);
  const { env } = await import("../src/config/env.js");
  env.CONSENT_REQUIRED = true;
  try {
    assert.equal((await add(b, 403)).error, "CONSENT_REQUIRED");
    await post(b, "/progress/body-weight", { weightKg: 75 }, 403);
    assert.equal((await post(b, "/nutrition/analyze", { description: "rice" }, 403)).error, "CONSENT_REQUIRED");
  } finally {
    env.CONSENT_REQUIRED = false;
  }
  const yes = decision(b, "accept"),
    key = randomUUID();
  await decide(a, yes, 403);
  await decide(b, { ...yes, version: 99 }, 400);
  await decide(b, { ...yes, purpose: "other" }, 400);
  await decide(b, { ...yes, text: "x" }, 400);
  await put4(b, "/consents", yes, 400);
  await decide(b, yes, 200, key);
  await decide(b, yes, 200, key);
  await decide(b, decision(b, "accept"));
  const { items } = await get(b, "/consents");
  assert.deepEqual(items, [{ purpose: "body", version: 1, acceptedAt: yes.at }]);
  assert.ok(!(await get(a, "/consents")).items.length);
  await add(b);
  assert.equal(await bodies(b), kept + 2);

  await decide(b, decision(b, "revoke"));
  assert.deepEqual((await get(b, "/consents")).items, []);
  assert.equal(await bodies(b), kept + 2);
  await add(b, 403);
  // Accepted before the withdrawal, but only sent now by a device that was offline.
  await decide(b, decision(b, "accept", { at: yes.at }));
  assert.deepEqual((await get(b, "/consents")).items, []);
  const removable = (await get(b, "/progress/body")).items[0].id;
  await put4(b, "/progress/body", { action: "remove", id: removable, owner: b.user.id }, 200, randomUUID());

  const before = new Date().toISOString();
  await new Promise((r) => setTimeout(r, 5));
  await decide(b, decision(b, "accept"));
  await add(b);
  // A withdrawal older than the current authorization erases only what came before it.
  await decide(b, decision(b, "revoke", { at: before, erase: true }));
  assert.equal(await bodies(b), 1);
  assert.equal((await get(b, "/consents")).items.length, 1);
  const others = await bodies(a);
  await decide(b, decision(b, "revoke", { erase: true }));
  assert.equal(await bodies(b), 0);
  assert.equal(await bodies(a), others);
  const proof = await prisma.consent.findMany({ where: { userId: b.user.id } });
  assert.ok(proof.length === 2 && proof.every((x) => x.revokedAt >= x.acceptedAt));

  const ai = { purpose: "meal_ai" };
  await decide(b, decision(b, "revoke", { ...ai, erase: true }), 400);
  await decide(b, decision(b, "accept", ai));
  await post(b, "/nutrition/analyze", { description: "rice" }, 503);
  await decide(b, decision(b, "revoke", ai));
  await post(b, "/nutrition/analyze", { description: "rice" }, 403);
});
test("estimate: a draft is never saved, one request is sent and bad answers are refused", async (t) => {
  const { env } = await import("../src/config/env.js");
  const { draftOf } = await import("../src/nutrition/estimate.js");
  const url = "/nutrition/estimate",
    ask = { description: "arroz e frango" },
    real = globalThis.fetch,
    asked = [];
  const food = (extra) => ({ name: "Arroz", grams: 150, calories: 128, proteinGrams: 2.5, carbohydratesGrams: 28, fatGrams: 0.2, ...extra });
  const reply = (value, status = "completed") => () =>
    Response.json({ id: "x", status, steps: [{ type: "model_output", content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value) }] }] });
  let answer = reply({ items: [food(), food({ name: "Molho", grams: null, calories: 5000, fatGrams: null })] });
  globalThis.fetch = async (target, options) => {
    const request = target instanceof Request ? target : null;
    if (!(request?.url ?? String(target)).startsWith("https://generativelanguage.googleapis.com/")) return real(target, options);
    asked.push(await (request ?? new Request(target, options)).text());
    return answer();
  };
  t.after(() => {
    globalThis.fetch = real;
    Object.assign(env, { GEMINI_API_KEY: "", NUTRITION_AI_DAILY_PER_USER: 10, NUTRITION_AI_DAILY_TOTAL: 90 });
  });
  // Created in the database, because the limit for new accounts is shared by the whole suite.
  const person = async (name) => {
    const user = await prisma.user.create({ data: { name, email: name + "@example.org", passwordHash: "x" } });
    const { id: sid } = await prisma.authSession.create({ data: { userId: user.id, expiresAt: new Date(Date.now() + 3600000) } });
    const accessToken = jwt.sign({ sid, sub: user.id }, process.env.JWT_SECRET, { issuer: "hipertrofia-app-api", expiresIn: "15m" });
    return { user, accessToken };
  };
  const [ia, other] = [await person("ia"), await person("ia-b")];
  // The limit per minute is also active. This starts another minute for both.
  const { pace } = await import("../src/routes/nutrition.routes.js");
  const nextMinute = () => [ia, other].forEach((x) => pace.resetKey(x.user.id));
  const meals = () => prisma.meal.count({ where: { userId: { in: [ia.user.id, other.user.id] } } });

  await post(null, url, ask, 401);
  // Even with CONSENT_REQUIRED off, nothing goes without an authorization.
  assert.equal((await post(ia, url, ask, 403)).error, "CONSENT_REQUIRED");
  for (const user of [ia, other]) await decide(user, decision(user, "accept", { purpose: "meal_ai" }));
  await post(ia, url, ask, 503);
  env.GEMINI_API_KEY = "test-key";
  await post(ia, url, {}, 400);
  await post(ia, url, { ...ask, userId: other.user.id }, 400);
  assert.equal(asked.length, 0);
  assert.equal(await prisma.aiUsage.count({ where: { userId: ia.user.id } }), 0, "refused requests are not counted");

  const result = await post(ia, url, ask, 200);
  assert.deepEqual(result, {
    items: [food(), food({ name: "Molho", grams: null, calories: null, fatGrams: null })],
    left: 9,
    simulated: false,
  });
  assert.equal(await meals(), 0);
  const sent = JSON.parse(asked[0]);
  assert.equal(sent.store, false);
  assert.deepEqual(sent.generation_config, { max_output_tokens: 4000, thinking_level: "low" });
  assert.ok(!asked[0].includes(ia.user.id) && !asked[0].includes(ia.user.email));

  // Cut, invalid or failed answers reach the app as a failure, after a single request.
  const silent = console.error;
  console.error = () => {};
  try {
    for (const bad of [reply('{"items":[', "incomplete"), reply("texto"), reply({ items: [{ name: "x" }] }), () => Response.json({}, { status: 503 })]) {
      const before = asked.length;
      nextMinute();
      answer = bad;
      await post(ia, url, ask, 502);
      assert.equal(asked.length, before + 1);
    }
  } finally {
    console.error = silent;
  }
  answer = reply({ items: [] });
  assert.deepEqual((await post(ia, url, ask, 200)).items, []);

  nextMinute();
  for (let i = 0; i < 8; i++) await post(ia, url, {}, 400);
  assert.equal((await post(ia, url, ask, 429)).error, "RATE_LIMIT");
  nextMinute();
  env.NUTRITION_AI_DAILY_PER_USER = 7;
  const count = async (userId) => (await prisma.aiUsage.findUnique({ where: { userId } })).count;
  assert.equal(await count(ia.user.id), 6);
  const total = asked.length;
  // Two at once: only one fits.
  const race = await Promise.all([0, 1].map(() => fetch(base + url, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + ia.accessToken }, body: JSON.stringify(ask) })));
  assert.deepEqual(race.map((x) => x.status).sort(), [200, 429]);
  assert.equal((await post(ia, url, ask, 429)).error, "AI_LIMIT");
  assert.equal(asked.length, total + 1);
  assert.equal((await post(other, url, ask, 200)).left, 6, "the limit of one person does not affect another");
  await prisma.aiUsage.update({ where: { userId: ia.user.id }, data: { day: new Date("2026-01-01") } });
  assert.equal((await post(ia, url, ask, 200)).left, 6, "a new day starts over");
  // The total survives the deletion of an account and blocks everybody.
  const spent = (await prisma.aiDailyTotal.findMany()).reduce((sum, x) => sum + x.count, 0);
  assert.equal(spent, asked.length);
  env.NUTRITION_AI_DAILY_TOTAL = spent;
  await prisma.user.delete({ where: { id: ia.user.id } });
  assert.equal(await prisma.aiUsage.count({ where: { userId: ia.user.id } }), 0);
  assert.match((await post(other, url, ask, 429)).message, /para todos/);
  assert.equal(await count(other.user.id), 1, "a refused request is not counted");
  assert.equal(asked.length, spent);

  // Installed versions: the same limits, and an incomplete estimate never becomes zero.
  env.NUTRITION_AI_DAILY_TOTAL = 90;
  answer = reply({ items: [food(), food({ name: "Feijão", grams: 100 })] });
  const old = await post(other, "/nutrition/analyze", ask);
  assert.deepEqual([old.source, old.calories, old.proteinGrams], ["TEXT", 320, 6.25]);
  answer = reply({ items: [food({ grams: null })] });
  await post(other, "/nutrition/analyze", ask, 502);
  assert.equal(await meals(), 1);

  // The diary accepts a reviewed estimate and remembers whether it was changed.
  const at = "2026-05-23T12:00:00.000Z";
  for (const [extra, edited] of [[{ source: "IMAGE" }, false], [{ source: "TEXT", at }, true]]) {
    const op = meal8(other, { consumedAt: at, ...extra });
    await write8(other, op);
    const day = await get(other, "/nutrition/diary?from=2026-05-23T00:00:00.000Z&to=2026-05-24T00:00:00.000Z");
    assert.deepEqual([day.meals[0].source, day.meals[0].edited], [extra.source, edited]);
    await write8(other, { action: "remove", id: op.id, owner: other.user.id });
  }

  const [odd] = draftOf({ items: [food({ name: " <i>\u0000Bolo ", proteinGrams: 60, carbohydratesGrams: 60, fatGrams: -1 }), food({ name: " " })] });
  assert.deepEqual(odd, food({ name: "i Bolo", proteinGrams: null, carbohydratesGrams: null, fatGrams: null }));
  assert.throws(() => draftOf({ items: Array(21).fill(food()) }));
});
test("two devices: offline measurement after a remote withdrawal waits for a new decision", async (t) => {
  const { DatabaseSync } = await import("node:sqlite");
  const { training, sqlite } = await import("../../frontend/src/utils/local.ts");
  const { bodyStore } = await import("../../frontend/src/utils/body.ts");
  const { isDecision } = await import("../../frontend/src/utils/consented.ts");
  function device() {
    const db = new DatabaseSync(":memory:");
    t.after(() => db.close());
    const kv = sqlite({
      execSync: (q) => db.exec(q),
      getFirstSync: (q, ...args) => db.prepare(q).get(...args),
      getAllSync: (q, ...args) => db.prepare(q).all(...args),
      runSync: (q, ...args) => db.prepare(q).run(...args),
    });
    return bodyStore(training(kv, b.user.id, randomUUID), b.user.id, randomUUID);
  }
  async function send(op, key) {
    const response = await fetch(base + (isDecision(op) ? "/consents" : "/progress/body"), {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + b.accessToken,
        "Idempotency-Key": key,
      },
      body: JSON.stringify(op),
    });
    const value = await response.json();
    if (!response.ok) throw Object.assign(Error(value.message), { status: response.status, code: value.error });
    return value;
  }
  const load = async () => (await get(b, "/progress/body")).items;
  const consent = async () => {
    const row = (await get(b, "/consents")).items.find((x) => x.purpose === "body");
    return row ? { version: row.version, at: row.acceptedAt } : null;
  };
  const row = (minute) => {
    const { owner, ...op } = measure(b);
    return { ...op, measuredAt: "2026-01-01T10:0" + minute + ":00.000Z" };
  };
  const first = device(),
    second = device();
  first.accept();
  first.accept();
  first.record(row(1));
  assert.deepEqual(first.read().queue.map((j) => j.op.action), ["accept", "add"]);
  await first.drain(send);
  await second.pull(load, consent);
  assert.equal(second.read().consent.version, 1);
  second.record(row(2));
  second.record(row(3));
  await new Promise((r) => setTimeout(r, 5));
  first.revoke(true);
  assert.equal(first.read().rows.length, 0);
  await first.drain(send);
  await second.drain(send);
  assert.ok(second.read().refused && second.read().consent === null);
  assert.equal(second.read().queue.length, 2);
  assert.equal(await bodies(b), 0);
  // A refused measurement can be discarded without ever leaving the device.
  second.record({ action: "remove", id: second.read().queue[0].op.id });
  assert.equal(second.read().queue.length, 1);
  second.accept();
  await second.drain(send);
  assert.equal(second.read().queue.length, 0);
  assert.equal(await bodies(b), 1);
  await second.pull(load, consent);
  assert.ok(second.read().consent && !second.read().refused);
});
const night9 = (user, extra = {}) => ({
  action: "add",
  id: randomUUID(),
  owner: user.user.id,
  salt: randomUUID(),
  sleptAt: "2026-06-10T02:00:00.000Z",
  wokeAt: "2026-06-10T10:00:00.000Z",
  sleptOffset: -180,
  wokeOffset: -180,
  awakeMinutes: null,
  quality: 4,
  ...extra,
});
const sleep9 = (user, op, status = 200, key = randomUUID()) => put4(user, "/progress/sleep", op, status, key);
const nights = async (user) => (await get(user, "/progress/sleep")).items;
test("sleep: authorization, limits, replay, late corrections, deletion, erasure and isolation", async () => {
  await new Promise((resolve) => server.close(resolve));
  server = (await import("../src/app.js?sleep")).default.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api/v1";
  const purpose = { purpose: "sleep" },
    op = night9(a),
    key = randomUUID();
  await get(null, "/progress/sleep", 401);
  // Always required: no installed version records sleep.
  assert.equal((await sleep9(a, op, 403)).error, "CONSENT_REQUIRED");
  await decide(a, decision(a, "accept", purpose));
  for (const bad of [
    { wokeAt: op.sleptAt }, { wokeAt: "2026-06-11T02:00:00.001Z" }, { awakeMinutes: 480 }, { awakeMinutes: -1 },
    { quality: 0 }, { quality: 6 }, { quality: 2.5 }, { sleptOffset: 900 }, { salt: undefined }, { source: "WATCH" },
    { sleptAt: new Date(Date.now() + 2 * 86400000).toISOString(), wokeAt: new Date(Date.now() + 2.2 * 86400000).toISOString() },
  ])
    await sleep9(a, { ...op, ...bad }, 400);
  await sleep9(b, op, 403);
  await sleep9(a, op, 200, key);
  await sleep9(a, op, 200, key);
  const { action, owner, salt, ...stored } = op;
  assert.deepEqual(await nights(a), [{ ...stored, source: "MANUAL" }]);
  assert.deepEqual(await nights(b), []);

  // The receipt cannot be used to guess the answers: every other field is known here.
  const { createHash } = await import("node:crypto");
  const digest = (body) => createHash("sha256").update(JSON.stringify(["PUT", "/sleep", body])).digest("hex");
  const receipt = await prisma.mutationReceipt.findUnique({ where: { userId_key: { userId: a.user.id, key } } });
  assert.equal(digest(op), receipt.digest);
  assert.notEqual(digest({ ...op, salt: undefined }), receipt.digest);
  assert.ok(!JSON.stringify([receipt, await prisma.sleepEntry.findMany()]).includes(salt));

  const edit = (extra, at) => ({ ...op, action: "edit", at: new Date(at).toISOString(), ...extra });
  await sleep9(a, edit({ quality: 2 }, Date.now()));
  await sleep9(a, edit({ quality: 5 }, Date.now() - 60000));
  assert.equal((await nights(a))[0].quality, 2);
  await sleep9(a, edit({ quality: null, awakeMinutes: 20 }, Date.now()));
  assert.deepEqual([(await nights(a))[0].quality, (await nights(a))[0].awakeMinutes], [null, 20]);
  // Another account can neither change nor delete it, even knowing the id.
  await decide(b, decision(b, "accept", purpose));
  await sleep9(b, { ...edit({ quality: 1 }, Date.now()), owner: b.user.id });
  await sleep9(b, { action: "remove", id: op.id, owner: b.user.id });
  assert.equal((await nights(a))[0].quality, null);
  // The same night from another device is kept, for the person to choose.
  const twin = night9(a);
  await sleep9(a, twin);
  assert.equal((await nights(a)).length, 2);
  const first = await get(a, "/progress/sleep?limit=1");
  const rest = await get(a, "/progress/sleep?limit=1&" + new URLSearchParams(first.next));
  assert.deepEqual([first.items[0].id, rest.items[0].id].sort(), [op.id, twin.id].sort());
  await get(a, "/progress/sleep?limit=201", 400);
  for (let i = 0; i < 2; i++) await sleep9(a, { action: "remove", id: op.id, owner: a.user.id });
  await sleep9(a, edit({}, Date.now()));
  assert.deepEqual((await nights(a)).map((x) => x.id), [twin.id]);

  await sleep9(b, night9(b));
  const weights = await bodies(a);
  await decide(a, decision(a, "revoke", { ...purpose, erase: true }));
  assert.deepEqual([(await nights(a)).length, (await nights(b)).length, await bodies(a)], [0, 1, weights]);
  await sleep9(a, night9(a), 403);
  // One purpose never covers the other.
  await decide(a, decision(a, "accept"));
  await sleep9(a, night9(a), 403);
});
test("body: the salt is accepted and never stored; earlier versions still work without it", async () => {
  await decide(a, decision(a, "accept"));
  const op = { ...measure(a), salt: randomUUID() },
    key = randomUUID();
  for (let i = 0; i < 2; i++) await put4(a, "/progress/body", op, 200, key);
  await put4(a, "/progress/body", { ...op, id: randomUUID(), salt: "x" }, 400, randomUUID());
  await put4(a, "/progress/body", { ...measure(a), measuredAt: "2026-06-01T10:00:00.000Z" }, 200, randomUUID());
  const row = await prisma.bodyWeightEntry.findUnique({ where: { id: op.id } });
  const receipt = await prisma.mutationReceipt.findUnique({ where: { userId_key: { userId: a.user.id, key } } });
  assert.ok(!JSON.stringify([row, receipt]).includes(op.salt));
});
const daily = (user, values, { at = new Date().toISOString(), ...extra } = {}) => ({
  action: "add",
  id: randomUUID(),
  owner: user.user.id,
  salt: randomUUID(),
  day: "2026-06-10",
  answers: Object.fromEntries(Object.entries(values).map(([k, value]) => [k, { value, at }])),
  ...extra,
});
const undo = (user, extra) => {
  const { answers, ...op } = daily(user, {}, { action: "remove", ...extra });
  return { ...op, at: extra?.at ?? new Date().toISOString() };
};
const check9 = (user, op, status = 200, key = randomUUID()) => put4(user, "/progress/check-ins", op, status, key);
const checks = async (user) => (await get(user, "/progress/check-ins")).items.map(({ id, ...x }) => x);
test("check-in: authorization, one a day, answers joined by time, deletion, erasure and isolation", async () => {
  await new Promise((resolve) => server.close(resolve));
  server = (await import("../src/app.js?checkin")).default.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api/v1";
  const purpose = { purpose: "check_in" },
    none = { day: "2026-06-10", energy: null, fatigue: null, stress: null, recovery: null },
    early = "2026-06-10T10:00:00.000Z",
    late = "2026-06-10T12:00:00.000Z",
    key = randomUUID(),
    op = daily(a, { energy: 2, stress: 5 }, { at: late });
  await get(null, "/progress/check-ins", 401);
  // The authorization for sleep does not cover this one.
  await decide(a, decision(a, "accept", { purpose: "sleep" }));
  assert.equal((await check9(a, op, 403)).error, "CONSENT_REQUIRED");
  await decide(a, decision(a, "accept", purpose));
  for (const bad of [
    daily(a, {}), daily(a, { energy: 0 }), daily(a, { energy: 6 }), daily(a, { energy: 1.5 }), daily(a, { pain: 1 }),
    { ...op, salt: undefined }, { ...op, day: "2026-02-31" }, { ...op, day: "10/06/2026" }, { ...op, notes: "x" },
    { ...op, day: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10) },
  ])
    await check9(a, bad, 400);
  await check9(b, op, 403);
  for (let i = 0; i < 2; i++) await check9(a, op, 200, key);
  assert.deepEqual(await checks(a), [{ ...none, energy: 2, stress: 5 }]);
  assert.deepEqual(await checks(b), []);
  const receipt = await prisma.mutationReceipt.findUnique({ where: { userId_key: { userId: a.user.id, key } } });
  assert.ok(!JSON.stringify([receipt, await prisma.checkIn.findMany()]).includes(op.salt));
  // Another device, offline since earlier: the new question enters, the older answer does not replace the latest.
  await check9(a, daily(a, { energy: 5, fatigue: 3 }, { at: early }));
  assert.deepEqual(await checks(a), [{ ...none, energy: 2, stress: 5, fatigue: 3 }]);
  await check9(a, daily(a, { stress: null }, { action: "edit" }));
  assert.equal((await checks(a))[0].stress, null);
  // A fast clock does not win forever.
  await check9(a, daily(a, { recovery: 1 }, { at: new Date(Date.now() + 86400000).toISOString() }));
  await new Promise((r) => setTimeout(r, 5));
  await check9(a, daily(a, { recovery: 4 }, { action: "edit" }));
  assert.equal((await checks(a))[0].recovery, 4);

  await decide(b, decision(b, "accept", purpose));
  await check9(b, daily(b, { energy: 1 }));
  // A late deletion keeps what was answered after it. A current one leaves no row, even without authorization.
  await check9(a, undo(a, { at: early }));
  assert.deepEqual(await checks(a), [{ ...none, energy: 2, recovery: 4 }]);
  await decide(a, decision(a, "revoke", purpose));
  await check9(a, daily(a, { energy: 3 }), 403);
  await check9(a, undo(a));
  assert.equal(await prisma.checkIn.count({ where: { userId: a.user.id } }), 0);
  assert.equal((await checks(b)).length, 1);
  await check9(a, undo(a));
  // Clearing the last answer also leaves no row.
  await decide(a, decision(a, "accept", purpose));
  await check9(a, daily(a, { energy: 3 }));
  await check9(a, daily(a, { energy: null }, { action: "edit" }));
  assert.equal(await prisma.checkIn.count({ where: { userId: a.user.id } }), 0);
  for (const day of ["2026-06-08", "2026-06-09"]) await check9(a, daily(a, { energy: 3 }, { day }));
  const first = await get(a, "/progress/check-ins?limit=1");
  const rest = await get(a, "/progress/check-ins?limit=1&" + new URLSearchParams(first.next));
  assert.deepEqual([first.items[0].day, rest.items[0].day, rest.next], ["2026-06-09", "2026-06-08", null]);
  await decide(a, decision(a, "revoke", { ...purpose, erase: true }));
  assert.deepEqual([(await checks(a)).length, (await checks(b)).length], [0, 1]);
});
test("export: every kind of account data, nothing secret and nothing from others", async () => {
  const { Prisma } = await import("@prisma/client");
  // A new table linked to the account must be added to the file, and then to this list.
  const covered = {
    plans: "fichas",
    favorites: "favoritos",
    templates: "modelosAvulsos",
    privateExercises: "exerciciosProprios",
    sessions: "acessos",
    receipts: "operacoesRegistradas",
    consents: "autorizacoes",
    meals: "refeicoes",
    favoriteMeals: "refeicoesFavoritas",
    water: "agua",
    completeDays: "diasCompletos",
    calorieAdjustments: "ajustesDeCalorias",
    pantry: "itensEmCasa",
    recipes: "receitas",
    menuItems: "semanaPlanejada",
    sleep: "sono",
    checkIns: "checkIns",
    loadAdjustments: "ajustesDeCarga",
    dayChanges: "trocasDeDia",
    aiUsage: "usoDaIa",
    workouts: "treinos",
    bodyWeightEntries: "medidas",
  };
  const model = Prisma.dmmf.datamodel.models.find((x) => x.name === "User");
  assert.deepEqual(
    model.fields.filter((x) => x.kind === "object").map((x) => x.name).sort(),
    Object.keys(covered).sort(),
  );
  const userId = a.user.id;
  await decide(a, decision(a, "accept"));
  await prisma.meal.create({
    data: { userId, source: "TEXT", description: "Arroz", calories: 100.5, proteinGrams: 1, carbohydratesGrams: 1, fatGrams: 1 },
  });
  await prisma.favoriteMeal.create({ data: { id: randomUUID(), userId, name: "Vitamina", calories: 210.5 } });
  await decide(a, decision(a, "accept", { purpose: "sleep" }));
  await sleep9(a, night9(a));
  await decide(a, decision(a, "accept", { purpose: "check_in" }));
  await check9(a, daily(a, { energy: 4 }));
  await get(null, "/auth/export", 401);
  const file = await get(a, "/auth/export");
  assert.equal(file.conta.email, "ana@example.org");
  assert.equal(file.refeicoes.find((x) => x.description === "Arroz").calories, 100.5);
  assert.equal(file.agua.length, await prisma.waterEntry.count({ where: { userId } }));
  assert.ok(file.agua.length && "waterGoalMl" in file.conta);
  assert.deepEqual(file.conta.avoidFoods, ["camarão", "leite"]);
  assert.ok(file.diasCompletos.length);
  const rice = file.itensEmCasa.find((x) => x.name === "Arroz");
  assert.deepEqual([rice.amount, rice.unit, rice.labelDate, rice.place], [1500.5, "g", "2027-03", "cupboard"]);
  assert.deepEqual(Object.keys(file.diasCompletos[0]).sort(), ["complete", "day", "decidedAt"]);
  assert.match(file.diasCompletos[0].day, /^\d{4}-\d\d-\d\d$/);
  const vitamin = file.refeicoesFavoritas.at(-1);
  assert.deepEqual([vitamin.calories, vitamin.fatGrams], [210.5, null]);
  assert.match(file.autorizacoes[0].text, /^Autorizo/);
  assert.deepEqual([file.sono.length, file.sono[0].quality, file.sono[0].sleptOffset], [1, 4, -180]);
  assert.deepEqual([file.checkIns.length, file.checkIns[0].day, file.checkIns[0].energy, file.checkIns[0].stress], [1, "2026-06-10", 4, null]);
  assert.ok(file.modelosAvulsos.every((x) => x.planId === null));
  const where = { userId };
  const totals = {
    fichas: await prisma.trainingPlan.count({ where }),
    favoritos: await prisma.exerciseFavorite.count({ where }),
    modelosAvulsos: await prisma.workoutTemplate.count({ where: { userId, planId: null } }),
    exerciciosProprios: await prisma.exercise.count({ where: { ownerId: userId } }),
    treinos: await prisma.workout.count({ where }),
    medidas: await prisma.bodyWeightEntry.count({ where }),
  };
  for (const [key, n] of Object.entries(totals)) assert.equal(file[key].length, n, key);
  assert.ok(totals.fichas && totals.treinos && totals.exerciciosProprios && file.operacoesRegistradas);
  assert.ok(file.treinos.some((x) => x.exercises.some((e) => e.sets.length)));
  const text = JSON.stringify(file);
  const { passwordHash } = await prisma.user.findUnique({ where: { id: userId } });
  const tokens = await prisma.refreshToken.findMany();
  for (const secret of [passwordHash, "passwordHash", "requestHash", "digest", ...tokens.map((x) => x.hash)])
    assert.ok(!text.includes(secret));
  assert.ok(!text.includes(b.user.id) && !text.includes("bob@example.org"));
});
// A fresh HTTP instance keeps the real request limiter enabled without sharing its count.
async function restart(name) {
  await new Promise((resolve) => server.close(resolve));
  server = (await import("../src/app.js?" + name)).default.listen(0, "127.0.0.1");
  await once(server, "listening");
  base = "http://127.0.0.1:" + server.address().port + "/api/v1";
}
// Created in the database: the suite already used up the real sign-up limit.
async function account(name) {
  const { createAccessToken } = await import("../src/lib/jwt.js");
  const user = await prisma.user.create({ data: { name, email: name + "@example.org", passwordHash: "-" } });
  const session = await prisma.authSession.create({
    data: { userId: user.id, expiresAt: new Date(Date.now() + 3600000) },
  });
  return { user, accessToken: createAccessToken(user, session.id) };
}
test("suggested plans: off by default, isolated by account, nothing saved and accepted by the editor", async () => {
  const { env } = await import("../src/config/env.js");
  const { planDraft, validateMode } = await import("../src/controllers/plans.js");
  const { goals, suggest } = await import("../src/catalog/generator.js");
  const path = "/plans/suggestion";
  await restart("suggestion");
  const c = await account("cora"),
    d = await account("davi");
  await get(null, path, 401);
  assert.deepEqual(await get(c, path), { status: "unavailable" });
  try {
    env.PLAN_SUGGESTIONS = true;
    assert.equal((await get(c, path)).missing.length, 5);
    const answers = {
      goal: "hypertrophy",
      days: [1, 3, 5],
      minutes: 60,
      places: ["gym"],
      experience: "Intermediário",
      equipment: ["Máquina", "Polia", "Halteres", "Banco reto"],
    };
    for (const user of [c, d])
      await put4(user, "/plans/profile/save", { owner: user.user.id, version: 0, ...answers }, 200, randomUUID());
    const first = await get(c, path);
    assert.equal(first.status, "ready");
    assert.deepEqual(await get(d, path), first);

    // Private exercises, favorites and refusals of one account never reach the other.
    const own = await post(c, "/exercises", { name: "Supino da Cora", muscleGroup: "Peitoral", equipment: ["Halteres"] });
    await fav(c, own.id);
    const [refused, avoided, restricted] = first.draft.workouts[0].exercises.map((e) => e.exerciseId);
    const liked = catalog.find((e) => e.name === "Supino inclinado na máquina").id;
    await fav(c, liked);
    const preferences = await get(c, "/plans/preferences");
    await put4(c, "/plans/preferences/save", {
      ...preferences,
      entries: [
        { exerciseId: refused, kind: "reject" },
        { exerciseId: avoided, kind: "avoid" },
        { exerciseId: restricted, kind: "restrict" },
      ],
    });
    const mine = await get(c, path);
    const ids = mine.draft.workouts.flatMap((w) => w.exercises.map((e) => e.exerciseId));
    assert.ok(ids.includes(liked) && ![own.id, refused, avoided, restricted].some((id) => ids.includes(id)));
    assert.deepEqual(await get(d, path), first);

    // Archived in the catalog: gone from the suggestion.
    await prisma.exercise.update({ where: { id: refused }, data: { archivedAt: new Date() } });
    const without = await get(d, path);
    await prisma.exercise.update({ where: { id: refused }, data: { archivedAt: null } });
    assert.ok(!JSON.stringify(without).includes(refused));

    // Only the person saves it, by the usual path, and it does not replace the current plan.
    assert.equal((await get(c, "/plans")).length, 0);
    const saved = await post(c, "/plans", mine.draft);
    assert.ok(!saved.active);
    assert.equal(saved.workouts.length, 3);
    assert.equal(saved.workouts[0].exercises[0].sets.length, mine.draft.workouts[0].exercises[0].sets.length);

    // The app's own conversion, with every exercise of the first day swapped, is accepted as well.
    const { payload } = await import("../../frontend/src/utils/plans.ts");
    const { optionsFor, swapTo, toPlan } = await import("../../frontend/src/utils/suggestion.ts");
    await post(c, "/plans/" + saved.id + "/state", { action: "activate", version: saved.version }, 200);
    let swaps = {};
    mine.explain[0].exercises.forEach((_, e) => {
      const [option] = optionsFor(mine, swaps, 0, e);
      if (option) swaps = swapTo(mine, swaps, 0, e, option.exerciseId);
    });
    assert.ok(Object.keys(swaps).length > 3);
    const swapped = await post(c, "/plans", payload(toPlan(mine, swaps, answers)));
    assert.ok(!swapped.active && (await get(c, "/plans/" + saved.id)).active);
    const before = mine.draft.workouts[0].exercises.map((e) => e.exerciseId);
    for (const [place, id] of Object.entries(swaps)) {
      const at = Number(place.split("-")[1]);
      assert.equal(swapped.workouts[0].exercises[at].exerciseId, id);
      assert.notEqual(before[at], id);
    }

    const modes = new Map(catalog.map((e) => [e.id, e.tracking]));
    for (const goal of Object.keys(goals))
      for (const experience of ["Iniciante", "Intermediário", "Avançado"])
        for (const days of [[1], [1, 4], [1, 2, 4, 5], [1, 2, 3, 4, 5, 6, 7]])
          for (const equipment of [[], ["Elástico", "Barra fixa"], answers.equipment]) {
            const { draft } = suggest({ goal, experience, days, equipment, minutes: 90 });
            const parsed = planDraft.parse(draft);
            for (const e of parsed.workouts.flatMap((w) => w.exercises))
              for (const s of e.sets) validateMode(s, modes.get(e.exerciseId));
          }
    const times = [];
    for (let i = 0; i < 20; i++) {
      const start = performance.now();
      await get(d, path);
      times.push(performance.now() - start);
    }
    console.log("Suggestion HTTP ms", { max: Math.max(...times) });
    assert.ok(Math.max(...times) < 1000);
  } finally {
    env.PLAN_SUGGESTIONS = false;
  }
});
test("next load: off by default, isolated, late workouts, open and warm-up sets ignored, nothing changed", async () => {
  const { env } = await import("../src/config/env.js");
  const { startPlan } = await import("../../frontend/src/utils/execution.ts");
  const { numbers } = await import("../../frontend/src/utils/plans.ts");
  await restart("progression");
  const c = await account("elis"),
    d = await account("fabio");
  const bar = catalog.find((e) => e.tracking === "Carga e repetições" && e.equipment.includes("Barra reta"));
  const plank = catalog.find((e) => e.tracking === "Tempo" && e.equipment.join() === "Peso corporal");
  const range = { repetitions: 8, maxReps: 12 };
  const draft = (weightKg) => ({
    ...planBase,
    available: [1, 3],
    workouts: [1, 3].map((weekday) => ({
      name: "Treino " + weekday,
      weekdays: [weekday],
      exercises: [
        {
          exerciseId: bar.id,
          sets: [{ ...range, kind: "warmup", weightKg: 20 }, ...Array(3).fill({ ...range, weightKg })],
        },
        { exerciseId: plank.id, sets: Array(2).fill({ seconds: 30 }) },
      ],
    })),
  });
  let plan = await post(c, "/plans", draft(null));
  const other = await post(d, "/plans", draft(40));
  const url = "/plans/" + plan.id + "/progression";
  // A workout as the app creates it, finished some days ago.
  const train = async (user, from, index, ago, reps, kg, change = () => {}) => {
    const block = from.workouts[index];
    const run = startPlan(from, block, randomUUID, numbers);
    run.ended = Date.now() - ago * 86400000;
    run.started = run.ended - 3600000;
    run.items[0].sets = [
      done({ kind: "warmup", weightKg: 20, repetitions: 30 }),
      ...reps.map((repetitions) => done({ kind: "work", weightKg: kg, repetitions })),
    ];
    change(run);
    await pushRun(JSON.parse(JSON.stringify(run)), 0, 200, randomUUID(), user);
    return run;
  };
  await get(null, url, 401);
  assert.deepEqual(await get(c, url), { status: "unavailable" });
  try {
    env.LOAD_SUGGESTIONS = true;
    await get(d, url, 404);
    await get(c, "/plans/" + other.id + "/progression", 404);
    await get(c, "/plans/x/progression", 400);
    const ask = async (index = 0, item = 0) => (await get(c, url)).workouts[index].exercises[item];
    assert.equal((await ask()).reason, "no_history");

    await train(c, plan, 0, 9, [10, 10, 9], 40);
    const first = await ask();
    assert.deepEqual([first.action, first.options], ["save", [{ kind: "save", set: { weightKg: 40 } }]]);
    assert.equal(first.exerciseId, bar.id);
    // The other day of the same plan and the other account have their own history.
    assert.equal((await ask(1)).reason, "no_history");
    await train(d, other, 0, 2, [12, 12, 12], 40);
    await train(d, other, 0, 5, [12, 12, 12], 40);

    const saved = draft(40);
    saved.workouts.forEach((w, i) => (w.id = plan.workouts[i].id));
    plan = await put4(c, "/plans/" + plan.id, { ...saved, version: 1 });
    assert.equal((await ask()).reason, "in_range");
    const recent = await train(c, plan, 0, 2, [12, 12, 12], 40);
    assert.equal((await ask()).reason, "repeat");
    // Sent late from another phone: it belongs between the two, by date and not by arrival.
    const late = await train(c, plan, 0, 5, [12, 12, 12], 40);
    const before = await get(c, "/plans/" + plan.id);
    const up = await ask();
    assert.deepEqual([up.action, up.options], ["up", [{ kind: "up", set: { weightKg: 42.5 } }]]);
    assert.deepEqual(up.basedOn.map((x) => x.workoutId), [recent.id, late.id]);
    assert.equal(up.basedOn[0].at, new Date(recent.ended).toISOString());
    // An unfinished workout and sets that were not completed do not count.
    await train(c, plan, 0, 1, [1, 1, 1], 90, (run) => {
      run.ended = null;
    });
    await train(c, plan, 0, 1, [1, 1, 1], 90, (run) => {
      run.items[0].sets.slice(1).forEach((s) => (s.done = false));
    });
    assert.deepEqual(await ask(), up);
    assert.equal((await ask(0, 1)).reason, "no_history");
    // Reading never changes the plan, and turning the feature off hides it again.
    const answer = await get(c, url);
    assert.deepEqual([answer.version, answer.planVersion, answer.planId], [3, plan.version, plan.id]);
    assert.ok(answer.notice);
    assert.deepEqual(await get(c, "/plans/" + plan.id), before);
    // The suggested value is accepted by the usual save, and is not suggested again.
    const raised = structuredClone(saved);
    raised.workouts[0].exercises[0].sets.slice(1).forEach((s) => Object.assign(s, { ...up.options[0].set }));
    plan = await put4(c, "/plans/" + plan.id, { ...raised, version: plan.version });
    const next = (await get(c, "/plans/" + plan.id)).workouts[0].exercises[0].sets;
    assert.deepEqual(next.map((s) => Number(s.weightKg)), [20, 42.5, 42.5, 42.5]);
    assert.equal((await ask()).reason, "already");
    assert.equal((await get(d, "/plans/" + other.id + "/progression")).workouts[0].exercises[0].action, "up");

    // The same exercise done twice in one workout cannot be compared.
    await train(c, plan, 0, 0.5, [12, 12, 12], 40, (run) => {
      const copy = structuredClone(run.items[0]);
      copy.id = randomUUID();
      copy.sets.forEach((s) => (s.id = randomUUID()));
      run.items.push(copy);
    });
    assert.equal((await ask()).reason, "repeated");

    // One year, six workouts a week, eight exercises and four sets.
    const moves = catalog.filter((e) => e.tracking === "Carga e repetições").slice(0, 8);
    const big = await post(d, "/plans", {
      ...planBase,
      available: [1, 2, 3, 4, 5, 6],
      workouts: [1, 2, 3, 4, 5, 6].map((x) => ({
        name: "Dia " + x,
        weekdays: [x],
        exercises: moves.map((e) => ({ exerciseId: e.id, sets: Array(4).fill({ ...range, weightKg: 40 }) })),
      })),
    });
    const workouts = [],
      exercises = [],
      rows = [];
    for (let i = 0; i < 312; i++) {
      const id = randomUUID(),
        at = new Date(Date.now() - (i + 1) * 86400000);
      workouts.push({ id, userId: d.user.id, name: "x", templateId: big.workouts[i % 6].id, startedAt: at, finishedAt: at });
      moves.forEach((e, order) => {
        const item = randomUUID();
        exercises.push({ id: item, workoutId: id, exerciseId: e.id, exerciseName: e.name, order });
        for (let n = 1; n <= 4; n++)
          rows.push({ workoutExerciseId: item, setNumber: n, weightKg: 40, repetitions: 12, completed: true });
      });
    }
    await prisma.workout.createMany({ data: workouts });
    await prisma.workoutExercise.createMany({ data: exercises });
    await prisma.workoutSet.createMany({ data: rows });
    const times = [];
    for (let i = 0; i < 20; i++) {
      const start = performance.now();
      const r = await get(d, "/plans/" + big.id + "/progression");
      times.push(performance.now() - start);
      assert.ok(r.workouts.every((w) => w.exercises.length === 8 && w.exercises.every((e) => e.basedOn.length === 2)));
    }
    console.log("Progression HTTP ms", { max: Math.max(...times) });
    assert.ok(Math.max(...times) < 1000);
  } finally {
    env.LOAD_SUGGESTIONS = false;
  }
});
test("saving a suggested load: once, in the plan only, isolated, undone exactly and never over a later change", async () => {
  const { env } = await import("../src/config/env.js");
  const { startPlan } = await import("../../frontend/src/utils/execution.ts");
  const { numbers } = await import("../../frontend/src/utils/plans.ts");
  await restart("adjustment");
  const c = await account("gina"),
    d = await account("hugo");
  const bar = catalog.find((e) => e.tracking === "Carga e repetições" && e.equipment.includes("Barra reta"));
  const other = catalog.find((e) => e.tracking === "Peso corporal e repetições");
  const range = { repetitions: 8, maxReps: 12, restSeconds: 90 };
  const draft = {
    ...planBase,
    available: [1],
    workouts: [
      {
        name: "A",
        weekdays: [1],
        exercises: [
          {
            exerciseId: bar.id,
            notes: "devagar",
            sets: [{ ...range, kind: "warmup", weightKg: 20 }, ...Array(3).fill({ ...range, weightKg: 40, notes: "x" })],
          },
          { exerciseId: other.id, sets: Array(2).fill({ repetitions: 8, maxReps: 12 }) },
        ],
      },
    ],
  };
  const plan = await post(c, "/plans", draft);
  const url = "/plans/" + plan.id,
    path = url + "/progression";
  const train = async (ago, kg, reps = 12) => {
    const run = startPlan(await get(c, url), plan.workouts[0], randomUUID, numbers);
    run.ended = Date.now() - ago * 86400000;
    run.started = run.ended - 3600000;
    run.items[0].sets = Array.from({ length: 3 }, () => done({ kind: "work", weightKg: kg, repetitions: reps }));
    run.items[1].sets = Array.from({ length: 2 }, () => done({ kind: "work", repetitions: 12 }));
    await pushRun(JSON.parse(JSON.stringify(run)), 0, 200, randomUUID(), c);
    return run;
  };
  const row = async (item = 0) => {
    const answer = await get(c, path);
    return { ...answer.workouts[0].exercises[item], version: answer.planVersion };
  };
  const body = (x, set = x.options[0]?.set, kind = x.options[0]?.kind) => ({
    version: x.version, workoutId: plan.workouts[0].id, exerciseId: x.exerciseId, basedOn: x.basedOn[0].workoutId, kind, set,
  });
  const loads = async () => (await get(c, url)).workouts[0].exercises[0].sets.map((s) => s.weightKg && Number(s.weightKg));
  const undo = (x, adjustmentId, status = 200, key = randomUUID(), user = c) =>
    post(user, path + "/undo", { version: x.version, adjustmentId }, status, key);
  const saved = () => prisma.loadAdjustment.count({ where: { userId: c.user.id } });
  await train(5, 40);
  await train(2, 40);
  try {
    env.LOAD_SUGGESTIONS = true;
    const before = await get(c, url);
    const first = await row();
    assert.deepEqual([first.action, first.planned, first.step], ["up", { weightKg: 40 }, 2.5]);
    assert.equal((await row(1)).step, undefined);

    // Refused: another account, no key, other values, an unknown option, old data and the feature turned off.
    await post(null, path, body(first), 401);
    await post(d, path, body(first), 404, randomUUID());
    await post(c, path, body(first), 400);
    for (const set of [{}, { addedKg: 5 }, { weightKg: 42.5, seconds: 5 }, { weightKg: -1 }, { weightKg: 2001 }, { weightKg: 40.123 }, { weightKg: null }])
      await post(c, path, body(first, set), 400, randomUUID());
    await post(c, path, { ...body(first), extra: 1 }, 400, randomUUID());
    await post(c, path, body(first, { weightKg: 42.5 }, "lower"), 409, randomUUID());
    await post(c, path, { ...body(first), version: 99 }, 409, randomUUID());
    await post(c, path, { ...body(first), basedOn: randomUUID() }, 409, randomUUID());
    await post(c, path, body(first, { weightKg: 40 }), 409, randomUUID());
    env.LOAD_SUGGESTIONS = false;
    await post(c, path, body(first), 409, randomUUID());
    env.LOAD_SUGGESTIONS = true;
    assert.deepEqual(await get(c, url), before);
    assert.equal(await saved(), 0);

    // Twice at once with the same key, then again with another: a single change, with the value the person typed.
    const key = randomUUID();
    const answers = await Promise.all([1, 2].map(() => post(c, path, body(first, { weightKg: 41 }), 200, key)));
    assert.deepEqual(answers[0], answers[1]);
    await post(c, path, body(first, { weightKg: 41 }), 409, randomUUID());
    assert.equal(await saved(), 1);
    assert.deepEqual(await loads(), [20, 41, 41, 41]);
    const clean = (p) =>
      p.workouts[0].exercises.map((e) => [e.exerciseId, e.notes, e.sets.map(({ weightKg, ...s }) => s)]);
    assert.deepEqual(clean(await get(c, url)), clean(before));
    const after = await row();
    assert.deepEqual([after.action, after.reason, after.options], ["none", "saved", []]);
    assert.deepEqual(after.saved, { id: answers[0].id, before: { weightKg: 40 }, after: { weightKg: 41 } });
    assert.equal(after.version, answers[0].planVersion);

    // Undone exactly once, by the owner, and the suggestion comes back.
    await undo(after, after.saved.id, 404, randomUUID(), d);
    await undo(after, randomUUID(), 404);
    await undo(first, after.saved.id, 409);
    const again = randomUUID();
    assert.deepEqual(await undo(after, after.saved.id, 200, again), await undo(after, after.saved.id, 200, again));
    assert.deepEqual(await loads(), [20, 40, 40, 40]);
    const back = await row();
    assert.deepEqual([back.action, back.saved], ["up", undefined]);
    await undo(back, after.saved.id, 404);

    // Repetitions move together, and two exercises are kept apart.
    const reps = await row(1);
    assert.deepEqual(reps.planned, { repetitions: 8, maxReps: 12 });
    await post(c, path, body(reps, { repetitions: 15, maxReps: 14 }), 400, randomUUID());
    await post(c, path, body(reps, { repetitions: 10 }), 400, randomUUID());
    await post(c, path, body(reps), 200, randomUUID());
    assert.equal((await row()).action, "up");

    // A later change by the person is never overwritten.
    const second = await row();
    const { id } = await post(c, path, body(second), 200, randomUUID());
    const changed = await get(c, url);
    const edited = {
      ...draft,
      version: changed.version,
      workouts: [{ ...draft.workouts[0], id: plan.workouts[0].id, exercises: JSON.parse(JSON.stringify(draft.workouts[0].exercises)) }],
    };
    edited.workouts[0].exercises[0].sets[1].weightKg = 45;
    await put4(c, url, edited);
    const now = await row();
    assert.deepEqual([now.reason, now.saved], ["saved", undefined]);
    await undo(now, id, 409);
    assert.deepEqual(await loads(), [20, 45, 40, 40]);

    // The next workout brings the next suggestion.
    edited.version = now.version;
    edited.workouts[0].exercises[0].sets[1].weightKg = 40;
    await put4(c, url, edited);
    await train(1, 42.5, 10);
    const next = await row();
    assert.deepEqual([next.reason, next.options[0].set], ["behind", { weightKg: 42.5 }]);

    // The person's own step belongs to the account and survives the older preference screens.
    const step = (user, exerciseId, value, status) => put4(user, "/plans/progression/step", { exerciseId, step: value }, status);
    await train(0.5, 42.5);
    await train(0.2, 42.5);
    assert.deepEqual((await row()).options[0].set, { weightKg: 45 });
    await step(c, bar.id, 1);
    for (const bad of [0, -1, 51, "1"]) await step(c, bar.id, bad, 400);
    await step(c, other.id, 1, 400);
    await step(c, randomUUID(), 1, 404);
    const preferences = await get(c, "/plans/preferences");
    assert.ok(!("steps" in preferences));
    await put4(c, "/plans/preferences/save", preferences);
    const profile = { goal: null, days: [], minutes: null, places: [], experience: null, equipment: null };
    await put4(c, "/plans/profile/save", { owner: c.user.id, version: preferences.version + 1, ...profile }, 200, randomUUID());
    const mine = await row();
    assert.deepEqual([mine.step, mine.options[0].set], [1, { weightKg: 43.5 }]);
    assert.ok(!(await prisma.user.findUnique({ where: { id: d.user.id } })).trainingOptions);
    await step(c, bar.id, null);
    assert.equal((await row()).step, 2.5);

    const file = await get(c, "/auth/export");
    assert.equal(file.ajustesDeCarga.length, 3);
    assert.deepEqual([file.ajustesDeCarga[0].exercise.name, file.ajustesDeCarga[0].after], [bar.name, { weightKg: 41 }]);
    assert.ok(file.ajustesDeCarga[0].undoneAt && !file.ajustesDeCarga[1].undoneAt);
    assert.equal((await get(d, "/auth/export")).ajustesDeCarga.length, 0);
  } finally {
    env.LOAD_SUGGESTIONS = false;
  }
});
test("moving a workout to another day: once, isolated, undone exactly, and the week the app reads", async () => {
  const { env } = await import("../src/config/env.js");
  const { startPlan } = await import("../../frontend/src/utils/execution.ts");
  const { numbers } = await import("../../frontend/src/utils/plans.ts");
  const { shiftPlan, weekState } = await import("../../frontend/src/utils/week.ts");
  // The days of an older plan count from its last change.
  const legacy = await prisma.trainingPlan.findUniqueOrThrow({ where: { id: db.ids[8] } });
  assert.deepEqual([legacy.scheduledAt, legacy.updatedAt], Array(2).fill(new Date("2026-11-02T10:00:00Z")));
  await restart("days");
  const c = await account("iris"),
    d = await account("joao");
  const bar = catalog.find((e) => e.tracking === "Carga e repetições");
  const exercises = [{ exerciseId: bar.id, notes: "devagar", sets: [{ repetitions: 8, weightKg: 40 }] }];
  const draft = {
    ...planBase,
    available: [1, 3, 5],
    workouts: [{ name: "A", weekdays: [1, 5], exercises }, { name: "B", weekdays: [3], exercises }],
  };
  let plan = await post(c, "/plans", draft);
  const url = "/plans/" + plan.id;
  const [A, B] = plan.workouts.map((w) => w.id);
  const since = async () => +(await prisma.trainingPlan.findUnique({ where: { id: plan.id } })).scheduledAt;
  const read = () => get(c, url + "/progression");
  const move = (extra = {}, status = 200, key = randomUUID(), user = c) =>
    post(user, url + "/days", { version: plan.version, workoutId: B, from: 3, to: 4, rule: 1, ...extra }, status, key);
  const undo = (changeId, version, status = 200, key = randomUUID(), user = c) =>
    post(user, url + "/days/undo", { version, changeId }, status, key);
  const shape = (p) => [p.available, p.workouts.map((w) => w.weekdays)];

  // Only what changes the days restarts the schedule.
  const keep = (extra = {}) => ({
    ...draft,
    version: plan.version,
    workouts: draft.workouts.map((w, i) => ({ ...w, id: [A, B][i], ...extra[i] })),
  });
  const old = new Date("2026-06-01T10:00:00Z");
  const age = () => prisma.trainingPlan.update({ where: { id: plan.id }, data: { scheduledAt: old } });
  await age();
  plan = await put4(c, url, keep({ 0: { name: "Peito", weekdays: [5, 1] }, 1: { exercises: [] } }));
  assert.equal(await since(), +old);
  plan = await put4(c, url, keep({ 0: { weekdays: [1] } }));
  assert.ok((await since()) > Date.now() - 60000);
  await age();
  plan = await put4(c, url, keep());
  assert.ok((await since()) > Date.now() - 60000);
  await age();
  plan.version = (await post(c, url + "/state", { action: "activate", version: plan.version }, 200)).version;
  assert.ok((await since()) > Date.now() - 60000);
  await age();
  plan.version = (await post(c, url + "/state", { action: "activate", version: plan.version }, 200)).version;
  assert.equal(await since(), +old);

  assert.deepEqual(await read(), { status: "unavailable" });
  await move({}, 409);
  try {
    env.LOAD_SUGGESTIONS = true;
    // Finished workouts of the last weeks, with something done. Loose ones come without the workout of the plan.
    const train = async (user, from, ago, change = () => {}) => {
      const run = startPlan(from, from.workouts[1], randomUUID, numbers);
      run.ended = Date.now() - ago * 86400000;
      run.started = run.ended - 3600000;
      run.items[0].sets = [done({ kind: "work", weightKg: 40, repetitions: 8 })];
      change(run);
      await pushRun(JSON.parse(JSON.stringify(run)), 0, 200, randomUUID(), user);
      return run;
    };
    const mine = await train(c, plan, 2);
    const loose = await train(c, plan, 20, (run) => delete run.source);
    await train(c, plan, 50);
    // Closed by an older version of the app without any set done.
    await prisma.workout.create({ data: { userId: c.user.id, name: "x", templateId: B, finishedAt: new Date() } });
    await train(c, plan, 1, (run) => (run.ended = null));
    await train(d, await post(d, "/plans", draft), 3);
    const { week } = await read();
    assert.deepEqual(week.done, [
      { id: mine.id, workoutId: B, at: new Date(mine.started).toISOString() },
      { id: loose.id, workoutId: null, at: new Date(loose.started).toISOString() },
    ]);
    assert.deepEqual([week.since, week.moved], [old.toISOString(), undefined]);
    assert.ok(Math.abs(Date.parse(week.asOf) - Date.now()) < 60000);

    // Refused: another account, no key, wrong days, a taken day, an older version and the feature turned off.
    const before = await get(c, url);
    await post(null, url + "/days", {}, 401);
    await move({}, 404, randomUUID(), d);
    await move({}, 400, null);
    for (const bad of [{ to: 0 }, { to: 8 }, { to: 4.5 }, { to: "4" }, { from: null }, { workoutId: "x" }, { extra: 1 }, { rule: 0 }])
      await move(bad, 400);
    for (const late of [{ from: 2 }, { to: 1 }, { to: 3 }, { version: 99 }, { workoutId: A }]) await move(late, 409);
    await move({ workoutId: randomUUID() }, 404);
    assert.deepEqual(await get(c, url), before);
    assert.equal(await prisma.dayChange.count(), 0);

    // Twice at once with the same key: a single change, the same the app makes on its copy.
    const key = randomUUID();
    const [first, again] = await Promise.all([move({}, 200, key), move({}, 200, key)]);
    assert.deepEqual(first, again);
    assert.equal(await prisma.dayChange.count(), 1);
    const after = await get(c, url);
    assert.deepEqual(shape(after), [[1, 3, 4, 5], [[1, 5], [4]]]);
    assert.deepEqual(shape(after), shape(shiftPlan(before, B, 3, 4)));
    assert.equal(after.version, first.planVersion);
    assert.deepEqual(after.workouts.map((w) => w.exercises), before.workouts.map((w) => w.exercises));
    const answer = await read();
    assert.deepEqual(answer.week.moved, { id: first.id, workoutId: B, from: 3, to: 4 });
    // The app understands the answer, and charges nothing to days that have just changed.
    const state = weekState(after, answer, [], { rows: {}, kept: {} }, new Date());
    assert.deepEqual([state.missed, state.habit, state.moved], [[], null, answer.week.moved]);

    // Undone once by the owner: the day that was opened closes again.
    await undo(first.id, after.version, 404, randomUUID(), d);
    await undo(randomUUID(), after.version, 404);
    await undo(first.id, plan.version, 409);
    const back = randomUUID();
    assert.deepEqual(await undo(first.id, after.version, 200, back), await undo(first.id, after.version, 200, back));
    const restored = await get(c, url);
    assert.deepEqual(shape(restored), shape(before));
    assert.equal((await read()).week.moved, undefined);
    await undo(first.id, restored.version, 404);

    // A later change of days is never overwritten.
    plan = restored;
    const second = await move({ to: 6 });
    const taken = keep({ 0: { weekdays: [1, 3] }, 1: { weekdays: [6] } });
    plan = await put4(c, url, { ...taken, available: [1, 3, 5, 6], version: second.planVersion });
    assert.equal((await read()).week.moved, undefined);
    await undo(second.id, plan.version, 409);
    assert.deepEqual(shape(await get(c, url)), [[1, 3, 5, 6], [[1, 3], [6]]]);

    const file = await get(c, "/auth/export");
    assert.deepEqual(
      file.trocasDeDia.map((x) => [x.template.name, x.fromDay, x.toDay, !!x.undoneAt]),
      [["B", 3, 4, true], ["B", 3, 6, false]],
    );
    assert.equal((await get(d, "/auth/export")).trocasDeDia.length, 0);
  } finally {
    env.LOAD_SUGGESTIONS = false;
  }
});
