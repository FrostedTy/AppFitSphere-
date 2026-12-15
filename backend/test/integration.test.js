import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { startDatabase } from "./database.js";

let db, prisma, server, base, a, b, privateId, officialId;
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
test("logout revokes both tokens", async () => {
  const login = await post(null, "/auth/login", credentials("ana"), 200);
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
  await prisma.meal.create({
    data: {
      userId: a.user.id,
      source: "TEXT",
      calories: 100,
      proteinGrams: 10,
      carbohydratesGrams: 10,
      fatGrams: 2,
    },
  });
  assert.equal((await get(b, "/nutrition/history")).meals.length, 0);
  assert.equal((await get(a, "/nutrition/history")).meals.length, 1);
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
    issuer: "hipertrofia-app-api", expiresIn: -1
  });
  let saved = null;
  const store = createSessionStore({
    uuid: randomUUID, read: async () => saved, write: async value => { saved = value; },
    renew: ({refreshToken,requestId}) => post(null,"/auth/refresh",{refreshToken,requestId},200),
    revoke: refreshToken => post(null,"/auth/logout",{refreshToken},204)
  });
  await store.login(key,login.refreshToken);
  const readProfile = async access => {
    const result = await fetch(base + "/auth/me", {headers:{Authorization:"Bearer "+access}});
    const body = await result.json();
    if (!result.ok) throw new ApiError(result.status,body.error,body.message);
    return body.user.id;
  };
  assert.deepEqual(await Promise.all([store.request(key,readProfile),store.request(key,readProfile)]),[sub,sub]);
  const renewed = saved;
  assert.ok(renewed.refreshToken !== login.refreshToken);
  await store.logout();
  assert.equal(saved,null);
  await get(renewed,"/auth/me",401);
});
