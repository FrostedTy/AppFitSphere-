import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { startPlan } from "../../frontend/src/utils/execution.ts";
import { numbers } from "../../frontend/src/utils/plans.ts";
import { analyze } from "../../frontend/src/utils/analysis.ts";
import target from "../../frontend/src/services/target.cjs";
import { catalog } from "../src/catalog/data.js";

function expect(ok, phase) {
  if (!ok) throw Error(phase);
}
export async function smoke(origin, log = console.log) {
  const local = process.env.NODE_ENV === "test" && /^http:\/\/127\.0\.0\.1:\d+$/.test(origin);
  const { approvedOrigin } = JSON.parse(
    readFileSync(new URL("../../frontend/homologation.json", import.meta.url)),
  );
  expect(local || target.isDedicatedOrigin(origin, approvedOrigin), "destino");
  async function request(label, path, account, method = "GET", data, status = 200, key = randomUUID()) {
    const start = performance.now();
    const response = await fetch(origin + path, {
      method,
      redirect: "error",
      signal: AbortSignal.timeout(120000),
      headers: {
        ...(account && { Authorization: "Bearer " + account.accessToken }),
        ...(data && { "Content-Type": "application/json", "Idempotency-Key": key }),
      },
      body: JSON.stringify(data),
    });
    const value = response.status === 204 ? null : await response.json();
    log(label, response.status, Math.round(performance.now() - start) + " ms");
    expect(response.status === status, label);
    return value;
  }
  const health = await request("saúde", "/health");
  expect(local ? health.status === "ok" && !health.environment : target.isTestService(health), "ambiente");
  const api = (label, path, ...args) => request(label, "/api/v1" + path, ...args);
  const create = async () => {
    const credentials = { email: randomUUID() + "@example.org", password: randomUUID() };
    const user = await api(
      "cadastro",
      "/auth/register",
      null,
      "POST",
      { name: "Teste sintético", ...credentials },
      201,
    );
    return { user, credentials };
  };
  const logout = (account) =>
    api("logout", "/auth/logout", null, "POST", { refreshToken: account.refreshToken }, 204);
  const first = await create();
  await logout(first.user);
  const login = await api("login", "/auth/login", null, "POST", first.credentials);
  const a = await api("renovação", "/auth/refresh", null, "POST", {
    refreshToken: login.refreshToken,
    requestId: randomUUID(),
  });
  const { user: b } = await create();
  try {
    expect(a.user.id === first.user.user.id && b.user.id !== a.user.id, "identidade");
    const list = await api("catálogo", "/exercises?limit=1", a);
    expect(list.page.total === 356, "total");
    const move = catalog.find((x) => x.tracking === "Carga e repetições");
    const search = await api("pesquisa", "/exercises?search=" + encodeURIComponent(move.name), a);
    expect(
      search.items.some((x) => x.id === move.id),
      "pesquisa",
    );
    const plan = await api(
      "ficha",
      "/plans",
      a,
      "POST",
      {
        name: "Teste Beta",
        available: [1, 5],
        workouts: [
          {
            name: "A",
            weekdays: [1, 5],
            exercises: [{ exerciseId: move.id, sets: [{ weightKg: 25, repetitions: 10 }] }],
          },
        ],
      },
      201,
    );
    await api("ativação", "/plans/" + plan.id + "/state", a, "POST", {
      action: "activate",
      version: plan.version,
    });
    const schedule = await api("semana", "/progress/schedule", a);
    expect(schedule.plan.id === plan.id && schedule.plan.workouts[0].weekdays.join() === "1,5", "semana");
    await api("ficha privada", "/plans/" + plan.id, b, "GET", undefined, 404);
    const run = startPlan(plan, plan.workouts[0], randomUUID, numbers);
    run.started -= 60000;
    const send = (label, base, key) =>
      api(label, "/execution", a, "PUT", { owner: a.user.id, run, base }, 200, key);
    const key = randomUUID();
    const ack = await send("início", 0, key);
    const retry = await send("repetição", 0, key);
    expect(ack.id === run.id && retry.id === ack.id && retry.revision === ack.revision, "idempotência");
    run.items[0].sets = [
      { id: randomUUID(), done: true, data: { weightKg: 30, repetitions: 8, kind: "work" } },
    ];
    await send("série", 1);
    run.ended = Date.now();
    await send("fim", 2);
    const history = await api("histórico", "/progress/history", a);
    expect(
      history.items.length === 1 &&
        history.items[0].run.id === run.id &&
        analyze(history.items).volume === 240,
      "progressão",
    );
    expect(!(await api("histórico privado", "/progress/history", b)).items.length, "isolamento");
    const op = {
      owner: a.user.id,
      action: "add",
      id: randomUUID(),
      weightKg: null,
      measurements: { waist: 78 },
      measuredAt: new Date().toISOString(),
      notes: null,
    };
    await api("entrada inválida", "/progress/body", a, "PUT", { ...op, measurements: { waist: 0 } }, 400);
    const at = new Date().toISOString();
    const consent = { id: randomUUID(), owner: a.user.id, purpose: "body", at };
    await api("aceite", "/consents", a, "PUT", { ...consent, action: "accept", version: 1 });
    expect((await api("aceite salvo", "/consents", a)).items[0].version === 1, "aceite");
    await api("medidas", "/progress/body", a, "PUT", op);
    expect((await api("leitura", "/progress/body", a)).items[0].id === op.id, "medida");
    expect(!(await api("medida privada", "/progress/body", b)).items.length, "privacidade");
    const profile = {
      owner: a.user.id,
      version: (await api("perfil vazio", "/plans/profile", a)).version,
      goal: "strength",
      experience: "Iniciante",
      days: [1, 5],
      minutes: 60,
      places: ["gym"],
      equipment: ["Halteres"],
    };
    const save = (label, data, status, key) =>
      api(label, "/plans/profile/save", a, "PUT", data, status, key);
    const profileKey = randomUUID();
    const saved = await save("perfil", profile, 200, profileKey);
    const again = await save("perfil repetido", profile, 200, profileKey);
    expect(saved.version === profile.version + 1 && again.version === saved.version, "perfil idempotente");
    await save("perfil antigo", { ...profile, goal: "habit" }, 409);
    // Beta 3 returns this document unchanged. The profile must survive.
    const shared = await api("preferências", "/plans/preferences", a);
    expect(!("profile" in shared) && shared.equipment.join() === "Halteres", "fonte única");
    await api("preferências salvas", "/plans/preferences/save", a, "PUT", shared);
    const kept = await api("perfil preservado", "/plans/profile", a);
    expect(kept.goal === "strength" && kept.minutes === 60 && kept.days.join() === "1,5", "perfil");
    expect((await api("perfil privado", "/plans/profile", b)).goal === null, "perfil isolado");
  } finally {
    try {
      await logout(a);
    } finally {
      await logout(b);
    }
  }
  await api(
    "revogação",
    "/auth/refresh",
    null,
    "POST",
    { refreshToken: a.refreshToken, requestId: randomUUID() },
    401,
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const origin = process.env.EXPO_PUBLIC_API_URL;
  if (
    process.argv[2] !== "--synthetic-beta" ||
    !target.isDedicatedOrigin(
      origin,
      JSON.parse(readFileSync(new URL("../../frontend/homologation.json", import.meta.url))).approvedOrigin,
    )
  )
    throw Error("Origem Beta não aprovada");
  smoke(origin).catch(() => {
    console.error("Falha na validação Beta. Confira a última fase registrada.");
    process.exitCode = 1;
  });
}
