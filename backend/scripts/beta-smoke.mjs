import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { startPlan } from "../../frontend/src/utils/execution.ts";
import { numbers } from "../../frontend/src/utils/plans.ts";
import { analyze } from "../../frontend/src/utils/analysis.ts";
import { training } from "../../frontend/src/utils/local.ts";
import { dayOf, mealStore } from "../../frontend/src/utils/meals.ts";
import { sleepStore } from "../../frontend/src/utils/sleep.ts";
import { checkInStore } from "../../frontend/src/utils/check-in.ts";
import { isDecision } from "../../frontend/src/utils/consented.ts";
import target from "../../frontend/src/services/target.cjs";
import { catalog } from "../src/catalog/data.js";

// The stores of the app over memory, so the queue and its requests are the real ones.
function device(owner) {
  const data = new Map();
  const store = training(
    {
      read: (k) => data.get(k) ?? null,
      write: (k, v) => void data.set(k, v),
      keys: (prefix) => [...data.keys()].filter((k) => k.startsWith(prefix)),
      remove: () => data.clear(),
    },
    owner,
    randomUUID,
  );
  return {
    meals: mealStore(store, owner, randomUUID),
    sleep: sleepStore(store, owner, randomUUID),
    checkIn: checkInStore(store, owner, randomUUID),
  };
}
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
  const erase = (label, { user, credentials }, status = 204, password = credentials.password) =>
    api(label, "/auth/delete", user, "POST", { password }, status);
  const logout = (account) =>
    api("logout", "/auth/logout", null, "POST", { refreshToken: account.refreshToken }, 204);
  const first = await create();
  await logout(first.user);
  const login = await api("login", "/auth/login", null, "POST", first.credentials);
  const a = await api("renovação", "/auth/refresh", null, "POST", {
    refreshToken: login.refreshToken,
    requestId: randomUUID(),
  });
  const second = await create(),
    b = second.user,
    owned = { ...first, user: a };
  let removed = false;
  try {
    expect(a.user.id === first.user.user.id && b.user.id !== a.user.id, "identidade");
    const list = await api("catálogo", "/exercises?limit=1", a);
    expect(list.page.total === catalog.length, "total");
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

    const phone = device(a.user.id),
      other = device(a.user.id),
      stranger = device(b.user.id);
    // Every change goes twice with the same key, as after a lost response.
    const twice = (label, path) => async (op, key) => {
      const url = isDecision(op) ? "/consents" : path;
      const ack = await api(label, url, a, "PUT", op, 200, key);
      const again = await api(label + " repetido", url, a, "PUT", op, 200, key);
      expect(ack.id === again.id && ack.action === again.action, label + " idempotente");
      return ack;
    };
    const diary = (account) => ({ from, to }) =>
      api("diário", "/nutrition/diary?from=" + from + "&to=" + to, account);
    const now = new Date().toISOString(),
      today = dayOf(now);
    const dish = { name: "Teste", kind: "lunch", portion: null, calories: 500.5, proteinGrams: null, carbohydratesGrams: 60, fatGrams: 0 };
    const meal = phone.meals.add(dish, now);
    await phone.meals.drain(twice("refeição", "/nutrition/diary"));
    phone.meals.edit(meal, { ...dish, calories: 450 }, now);
    phone.meals.toggleFavorite(dish);
    phone.meals.drink(300, now);
    phone.meals.setGoals({ calories: 2000, proteinGrams: null, carbohydratesGrams: null, fatGrams: null, water: 2500 });
    await phone.meals.drain(twice("diário alterado", "/nutrition/diary"));
    await other.meals.pull(diary(a));
    const [row, ...more] = other.meals.onDay(today),
      book = other.meals.read();
    expect(
      !more.length && row.id === meal && row.calories === 450 && row.proteinGrams === null && row.fatGrams === 0 && row.edited,
      "refeição lida",
    );
    expect(other.meals.waterOn(today).map((x) => x.ml).join() === "300" && book.favorites.length === 1, "água e favorita");
    expect(book.goals.calories === 2000 && book.goals.water === 2500 && book.goals.fatGrams === null, "metas");
    if (!local) expect(!book.analysis, "IA desligada");
    await stranger.meals.pull(diary(b));
    const empty = stranger.meals.read();
    expect(
      !empty.rows.length && !empty.water.length && !empty.favorites.length && Object.values(empty.goals).every((x) => x === null),
      "diário isolado",
    );
    // The installed Beta 4 still reads this route, which has no way to say "not informed".
    const old = await api("refeições na versão anterior", "/nutrition/history?date=" + today + "&timeZone=" + Intl.DateTimeFormat().resolvedOptions().timeZone, a);
    expect(old.meals.length === 1 && old.meals[0].source === "TEXT" && old.meals[0].description.includes("proteína"), "versão anterior");

    const hour = 3600000,
      woke = Date.now() - hour;
    const night = {
      sleptAt: new Date(woke - 8 * hour).toISOString(),
      wokeAt: new Date(woke).toISOString(),
      sleptOffset: -180,
      wokeOffset: -180,
      awakeMinutes: null,
      quality: 4,
    };
    await api(
      "sono sem autorização",
      "/progress/sleep",
      a,
      "PUT",
      { ...night, id: randomUUID(), owner: a.user.id, salt: randomUUID(), action: "add" },
      403,
    );
    phone.sleep.accept();
    phone.sleep.record(night);
    await phone.sleep.drain(twice("sono", "/progress/sleep"));
    phone.checkIn.accept();
    phone.checkIn.answer(today, "energy", 4);
    await phone.checkIn.drain(twice("check-in", "/progress/check-ins"));
    const items = (label, path, account) => async () => (await api(label, path, account)).items;
    await other.sleep.pull(items("sono lido", "/progress/sleep", a));
    await other.checkIn.pull(items("check-in lido", "/progress/check-ins", a));
    const slept = other.sleep.read().rows;
    expect(slept.length === 1 && slept[0].quality === 4 && slept[0].awakeMinutes === null, "sono");
    expect(other.checkIn.on(today).energy === 4 && other.checkIn.on(today).stress === null, "check-in");
    for (const path of ["/progress/sleep", "/progress/check-ins", "/consents"])
      expect(!(await items("dado privado", path, b)()).length, "recuperação isolada");

    const file = await api("baixar dados", "/auth/export", a),
      text = JSON.stringify(file);
    expect(
      file.conta.email === first.credentials.email &&
        [file.treinos, file.fichas, file.medidas, file.refeicoes, file.refeicoesFavoritas, file.agua, file.sono, file.checkIns].every(
          (x) => x.length === 1,
        ) &&
        file.autorizacoes.length === 3 &&
        file.autorizacoes.every((x) => x.text),
      "arquivo completo",
    );
    expect(!/password|tokenHash/i.test(text) && !text.includes(b.user.id) && !text.includes(second.credentials.email), "arquivo sem segredos");

    phone.sleep.revoke(true);
    await phone.sleep.drain(twice("retirada", "/progress/sleep"));
    expect(!(await items("sono apagado", "/progress/sleep", a)()).length, "apagar ao retirar");

    await erase("exclusão com senha errada", owned, 403, randomUUID());
    expect((await api("conta mantida", "/progress/history", a)).items.length === 1, "senha errada não apaga");
    await erase("exclusão", owned);
    removed = true;
    const gone = await api("conta excluída", "/auth/me", a, "GET", undefined, 401);
    expect(gone.error === "ACCOUNT_DELETED", "confirmação da exclusão");
    await api("login excluído", "/auth/login", null, "POST", first.credentials, 401);
    await api("outra conta mantida", "/auth/me", b);
    await logout(b);
    await api(
      "revogação",
      "/auth/refresh",
      null,
      "POST",
      { refreshToken: b.refreshToken, requestId: randomUUID() },
      401,
    );
  } finally {
    // No synthetic account stays on the server, even after a failure.
    try {
      if (!removed) await erase("limpeza", owned);
    } finally {
      const login = await api("login da limpeza", "/auth/login", null, "POST", second.credentials);
      await erase("limpeza", { ...second, user: login });
    }
  }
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
