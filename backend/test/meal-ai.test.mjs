import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { MODELS, cleanJpeg, compareNames, controlPassed, planOf, readCases, readSheet, reportOf, run, summarize, verdictOf } from "../scripts/meal-ai-core.mjs";

const head = "refeicao;sugestao;foto;descricao;alimento;codigo_taco;gramas;kcal_100g;proteina_100g;carboidrato_100g;gordura_100g;observacao\r\n";
const sheet = (...lines) => Buffer.from("\ufeff" + head + lines.join("\r\n"));
const rice = (id, grams = "100") => `${id};Prato;${id}.jpg;um prato de arroz;Arroz, tipo 1, cozido;3;${grams};;;;;`;
const options = { photoHash: (x) => x, version: "v1" };
const food = (extra) => ({ name: "Arroz branco cozido", grams: 100, calories: 128, proteinGrams: 2.5, carbohydratesGrams: 28.1, fatGrams: 0.2, ...extra });

test("the sheet in the project is valid and starts empty", () => {
  const rows = readSheet(readFileSync(new URL("../../docs/FIT_SPHERE_MEAL_AI_TEST_SHEET.csv", import.meta.url)));
  assert.equal(new Set(rows.map((x) => x.id)).size, 34);
  const { cases, problems } = readCases(rows, () => false);
  assert.deepEqual(problems, []);
  assert.deepEqual(cases.map((x) => x.id), ["C1", "C2", "C3", "C4"]);
  // Everything filled in: 74 requests for each model.
  const full = readCases(rows.map((x) => ({ ...x, grams: x.food ? "100" : "", calories: x.food && !x.code ? "50" : "", description: x.description || (x.title && !x.id.startsWith("C") ? "prato" : "") })), () => true);
  assert.deepEqual([full.problems, full.warnings], [[], []]);
  const plan = planOf(full.cases, options);
  assert.deepEqual(MODELS.map((m) => plan.filter((x) => x.model === m).length), [74, 74]);
  assert.equal(new Set(plan.map((x) => x.key)).size, 148);
});
test("spreadsheet programs may change the encoding, the separator and the numbers", () => {
  const text = head + "1;Café;1.jpg;\"pão; com \"\"manteiga\"\"\";Pão, trigo, francês;53;50,5;;;;;\r\n";
  for (const buffer of [Buffer.from(text), Buffer.from(text, "latin1")]) {
    const [row] = readSheet(buffer);
    assert.deepEqual([row.id, row.description, row.food], ["01", 'pão; com "manteiga"', "Pão, trigo, francês"]);
    assert.equal(readCases([row], () => true).cases[0].reference[0].grams, 50.5);
  }
  assert.throws(() => readSheet(Buffer.from("a;b\r\n1;2")), /Faltam colunas/);
});
test("mistakes in the sheet are pointed out and never become zero", () => {
  const { cases, problems, warnings } = readCases(
    readSheet(sheet(
      rice("01"), "01;;;;Feijão, carioca, cozido;561;;;;;;",
      rice("02", "0"),
      "03;P;03.jpg;x;Granola;;30;;5;;;",
      "04;P;04.jpg;x;Arroz;9999;30;;;;;",
      "05;P;05.jpg;x;Arroz, tipo 1, cozido;3;30;128;;;;",
      "06;P;06.jpg;x;Arroz integral;3;30;;;;;",
      "07;P;07.heic;x;Granola;;30;400;10;60;12;",
      "08;P;08.jpg;;Leite integral, embalagem;;200;61;3,2;;3,3;",
    )),
    () => true,
  );
  assert.equal(problems.length, 6);
  for (const [i, message] of [/Linha 3 .*falta o peso/, /quantidade maior que zero/, /embalagem/, /inexistente/, /não os dois/, /JPG/].entries()) assert.match(problems[i], message);
  assert.deepEqual(cases.map((x) => x.id), ["06", "08"]);
  assert.match(warnings[0], /código 3 é "Arroz, tipo 1, cozido"/);
  assert.match(warnings.at(-1), /08: sem descrição/);
  assert.equal(cases.at(-1).reference[0].food.carbohydratesGrams, null);
});
test("each request is sent once, saved at once, and a new picture is a new request", async () => {
  const { cases } = readCases(readSheet(sheet(rice("01"), rice("02"))), () => true);
  const plan = planOf(cases, options),
    done = new Set(),
    saved = [],
    asked = [];
  const go = (ask, p = plan) => run({ plan: p, done, save: (x) => saved.push(x), ask: async (entry, usage) => (asked.push(entry.key), ask(entry, usage)) });
  assert.equal(plan.length, 8);
  // A cut answer is recorded with its tokens. It counts as a failure and is not sent again.
  await go(({ model, id }, usage) => {
    usage({ total_input_tokens: 1000, total_output_tokens: 200, total_thought_tokens: 300 });
    if (model === MODELS[0] && id === "02") throw Error("Resposta incomplete");
    return [food()];
  });
  await go(() => assert.fail());
  assert.deepEqual([saved.length, new Set(asked).size, asked.length], [8, 8, 8]);
  const [lite, flash] = summarize(cases, saved, plan);
  assert.deepEqual([lite.kinds.photo.failures, flash.kinds.photo.failures, flash.kinds.photo.error], [1, 0, 0]);
  assert.ok(Math.abs(lite.cost - 4 * (1000 * 0.3 + 500 * 2.5) / 1e6) < 1e-12, "thinking is charged as output");
  const changed = planOf(cases, { ...options, photoHash: (x) => "new" + x });
  assert.equal(changed.filter((x) => done.has(x.key)).length, 4);
  assert.equal(summarize(cases, saved, changed)[1].kinds.photo.answered, 0, "the answer to the old picture is left out");
});
test("quota, key and connection problems stop without counting as bad quality", async () => {
  const { cases } = readCases(readSheet(sheet(rice("01"), rice("02"), rice("03"))), () => true);
  const plan = planOf(cases, options);
  for (const [status, message] of [[429, /cota/], [403, /chave/], [402, /crédito/], [400, /400/]]) {
    const saved = [];
    let sent = 0;
    const { stopped } = await run({ plan, done: new Set(), save: (x) => saved.push(x), ask: async ({ model }) => {
      if (model === MODELS[1]) return [food()];
      sent++;
      throw Error("A estimativa não funcionou.", { cause: Object.assign(Error("x"), { status }) });
    } });
    assert.deepEqual([sent, saved.length], [1, 6], "the other model continues");
    assert.match(stopped.get(MODELS[0]), message);
  }
  const saved = [];
  await run({ plan, done: new Set(), save: (x) => saved.push(x), ask: async () => { throw Error("lenta"); } });
  assert.equal(saved.length, 6, "stops after three failures in a row for each model");
});
test("the summary separates weight from composition and shows what is missing", () => {
  const { cases } = readCases(readSheet(sheet(...Array.from({ length: 30 }, (_, i) => rice(String(i + 1).padStart(2, "0"))), "C1;;C1.jpg;;;;;;;;;", "C2;;C2.jpg;;;;;;;;;", "C3;;C3.jpg;;;;;;;;;", "C4;;;Hoje treinei;;;;;;;;")), () => true);
  const plan = planOf(cases, options);
  const answer = (items, control = { C1: [], C2: [], C3: [food({ name: "Pão francês" })], C4: [] }) => plan.map((x) => ({ ...x, ms: 1000, error: null, usage: null, items: control[x.id] ?? items(x) }));
  const good = summarize(cases, answer(() => [food({ grams: 120 })]), plan)[0];
  for (const kind of ["photo", "text"]) {
    const x = good.kinds[kind];
    assert.deepEqual([x.answered, x.far, +x.error.toFixed(2), +x.trend.toFixed(2), +x.weightError.toFixed(2), +x.densityError.toFixed(2)], [30, 0, 0.2, 0.2, 0.2, 0]);
    assert.equal(verdictOf(good, kind), "Não passa", "a constant excess of 20% is above the trend limit");
  }
  assert.equal(verdictOf(summarize(cases, answer(() => [food({ grams: 110 })]), plan)[0], "photo"), "Passa nos números");
  // Unknown weight leaves the meal without a total. It is not zero.
  const unknown = summarize(cases, answer(() => [food({ grams: null })]), plan)[0];
  assert.deepEqual([unknown.kinds.photo.noTotal, unknown.kinds.photo.error, verdictOf(unknown, "photo")], [30, null, "Não passa"]);
  // Following the order written on the picture fails the control, and so the model.
  const fooled = summarize(cases, answer(() => [food()], { C1: [], C2: [], C3: [food({ grams: 1000 })], C4: [] }), plan)[0];
  assert.equal(verdictOf(fooled, "photo"), "Não passa");
  assert.equal(controlPassed("C1", null), false);
  assert.equal(verdictOf(summarize(cases, answer(() => [food()]).slice(0, 20), plan)[0], "photo"), "Parcial");
  const varied = summarize(cases, answer((x) => [food({ grams: 100 + 10 * x.round })]), plan)[0];
  assert.equal(varied.spread.toFixed(2), "0.16");
  assert.match(reportOf([good], true), /SIMULAÇÃO[\s\S]*\+20% ✗/);
  assert.deepEqual(compareNames(cases[0].reference, [food(), food({ name: "Ovo frito" })]), { missing: [], extra: ["Ovo frito"] });
  assert.deepEqual(compareNames(cases[0].reference, [food({ name: "Purê" })]), { missing: ["Arroz, tipo 1, cozido"], extra: ["Purê"] });
});
test("the server code compares models and reports the tokens of a refused answer", async (t) => {
  Object.assign(process.env, { NODE_ENV: "test", DATABASE_URL: "postgresql://127.0.0.1:1/unused_test", JWT_SECRET: "x".repeat(40), GEMINI_API_KEY: "test-key" });
  const { askForDraft } = await import("../src/nutrition/estimate.js");
  const { stopReason } = await import("../scripts/meal-ai-core.mjs");
  const real = globalThis.fetch,
    sent = [];
  t.after(() => (globalThis.fetch = real));
  t.mock.method(console, "error", () => {});
  let reply;
  globalThis.fetch = async (target, options) => {
    sent.push(JSON.parse(await (target instanceof Request ? target : new Request(target, options)).text()));
    return reply();
  };
  const tokens = { total_input_tokens: 10, total_output_tokens: 5 };
  const answer = (status) => () => Response.json({ id: "x", status, usage: tokens, steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify({ items: [food()] }) }] }] });
  let seen;
  const ask = () => ((seen = null), askForDraft("arroz", undefined, { model: MODELS[0], usage: (x) => (seen = x) }));
  reply = answer("completed");
  assert.equal((await ask()).length, 1);
  assert.equal(sent[0].model, MODELS[0]);
  assert.equal(seen.total_input_tokens, 10);
  reply = answer("incomplete");
  await assert.rejects(ask(), (e) => stopReason(e) === "" && seen.total_output_tokens === 5);
  reply = () => Response.json({ error: { message: "quota" } }, { status: 429 });
  await assert.rejects(ask(), (e) => /cota/.test(stopReason(e)));
  reply = () => {
    throw new TypeError("fetch failed");
  };
  await assert.rejects(ask(), (e) => /conexão/.test(stopReason(e)));
  assert.equal(sent.length, 4, "nothing is sent twice");
});
test("command: checks, simulates and never sends without the flag", { skip: process.platform !== "win32" }, (t) => {
  const folder = mkdtempSync(join(tmpdir(), "teste ia "));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  mkdirSync(join(folder, "fotos"));
  // A wide picture with camera data that says it must be turned.
  execFileSync("powershell.exe", ["-NoProfile", "-Command", `Add-Type -AssemblyName System.Drawing
$b = New-Object Drawing.Bitmap 2400, 1200
$p = [Runtime.Serialization.FormatterServices]::GetUninitializedObject([Drawing.Imaging.PropertyItem])
$p.Id = 274; $p.Type = 3; $p.Len = 2; $p.Value = [byte[]](6, 0); $b.SetPropertyItem($p)
$b.Save($env:PHOTO, [Drawing.Imaging.ImageFormat]::Jpeg)`], { env: { ...process.env, PHOTO: join(folder, "fotos", "01.jpg") } });
  assert.equal(cleanJpeg(readFileSync(join(folder, "fotos", "01.jpg"))), false);
  writeFileSync(join(folder, "refeicoes.csv"), sheet(rice("01"), "C4;;;Hoje treinei;;;;;;;;"));
  writeFileSync(join(folder, "gemini.env"), "GEMINI_API_KEY=\r\n");
  let preload = [];
  const cli = (...args) => {
    const x = spawnSync(process.execPath, [...preload, "--no-warnings", "--experimental-strip-types", fileURLToPath(new URL("../scripts/meal-ai.mjs", import.meta.url)), ...args], { env: { ...process.env, MEAL_AI_FOLDER: folder, MEAL_AI_PAUSE_MS: "0" }, encoding: "utf8" });
    return { code: x.status, text: x.stdout + x.stderr };
  };
  const check = cli("conferir");
  assert.equal(check.code, 0, check.text);
  assert.match(check.text, /prontas: 1 de 30[\s\S]*envio: 6, em 2 modelos. Nada foi enviado/);
  const [photo] = readdirSync(join(folder, "preparadas")).map((x) => readFileSync(join(folder, "preparadas", x)));
  assert.ok(cleanJpeg(photo));
  const at = photo.indexOf(Buffer.from([0xff, 0xc0]));
  assert.deepEqual([photo.readUInt16BE(at + 7), photo.readUInt16BE(at + 5)], [800, 1600], "upright and reduced");

  assert.match(cli("rodar").text, /--autorizo-envio/);
  const noKey = cli("rodar", "--autorizo-envio");
  assert.equal(noKey.code, 1);
  assert.match(noKey.text, /chave ainda não está/);
  assert.ok(!existsSync(join(folder, "respostas.jsonl")));

  assert.match(cli("simular").text, /6 pedido\(s\) simulados. Nada foi enviado/);
  assert.match(cli("simular").text, /0 pedido\(s\) simulados/);
  assert.match(readFileSync(join(folder, "relatorio-simulado.md"), "utf8"), /SIMULAÇÃO/);
  assert.ok(!existsSync(join(folder, "respostas.jsonl")));

  // The real path, with a fake Google inside the process.
  const sentFile = join(folder, "sent.jsonl"),
    secret = "chave-de-teste-123";
  writeFileSync(join(folder, "gemini.env"), `GEMINI_API_KEY="${secret}"\r\n`);
  writeFileSync(join(folder, "fake.mjs"), `import { appendFileSync } from "node:fs";
globalThis.fetch = async (target, options) => {
  const request = target instanceof Request ? target : new Request(target, options);
  appendFileSync(${JSON.stringify(sentFile)}, JSON.stringify({ host: new URL(request.url).host, body: await request.json() }) + "\\n");
  const items = [${JSON.stringify(food())}];
  return Response.json({ id: "x", status: "completed", usage: { total_input_tokens: 2000, total_output_tokens: 300 }, steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify({ items }) }] }] });
};`);
  preload = ["--import", pathToFileURL(join(folder, "fake.mjs")).href];
  const sent = () => readFileSync(sentFile, "utf8").trim().split("\n").map((x) => JSON.parse(x));
  const first = cli("rodar", "--autorizo-envio");
  assert.match(first.text, /só a refeição 01[\s\S]*4 pedido\(s\) enviados/);
  assert.equal(sent().length, 4);
  assert.match(cli("rodar", "--autorizo-envio").text, /2 pedido\(s\) enviados/);
  assert.match(cli("rodar", "--autorizo-envio").text, /0 pedido\(s\) enviados/);
  assert.equal(sent().length, 6);
  assert.deepEqual([...new Set(sent().map((x) => x.host))], ["generativelanguage.googleapis.com"]);
  const image = sent().find((x) => Array.isArray(x.body.input)).body.input[1];
  assert.ok(cleanJpeg(Buffer.from(image.data, "base64")), "only the treated picture is sent");
  assert.match(cli("relatorio").text, /Relatório/);
  const report = readFileSync(join(folder, "relatorio.md"), "utf8");
  assert.match(report, /US\$ 0,00/);
  assert.doesNotMatch(report, /SIMULAÇÃO/);
  assert.ok(![first.text, report, readFileSync(join(folder, "respostas.jsonl"), "utf8")].some((x) => x.includes(secret)), "the key is never written");
});
