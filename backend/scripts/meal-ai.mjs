// Quality test of the meal estimate, run by the owner on this computer. See docs/FIT_SPHERE_MEAL_AI_TEST.md.
// Uses neither the database nor any Fit Sphere server. Only "rodar --autorizo-envio" contacts Google.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { MODELS, cleanJpeg, planOf, readCases, readSheet, reportOf, run, summarize } from "./meal-ai-core.mjs";

const [command = "conferir", ...flags] = process.argv.slice(2);
const folder = resolve(process.env.MEAL_AI_FOLDER || fileURLToPath(new URL("../../teste-ia", import.meta.url)));
const file = (...name) => join(folder, ...name);
const hash = (data) => createHash("sha256").update(data).digest("hex");
const usage = `Comandos:
  conferir                 lê a planilha e as fotos e mostra o que falta; não envia nada
  simular                  faz o caminho completo com IA simulada; não envia nada
  rodar --autorizo-envio   envia ao Google. Na primeira vez, só uma refeição
  relatorio                refaz o relatório com as respostas já recebidas`;

function read(path, what) {
  try {
    return readFileSync(path);
  } catch (e) {
    if (e.code === "ENOENT") throw Error(`Não encontrei ${what}: ${path}`);
    if (e.code === "EBUSY" || e.code === "EPERM") throw Error(`Feche ${what} em outros programas e tente de novo.`);
    throw e;
  }
}

/** Same treatment as the app: upright, up to 1600 pixels, drawn again so that no camera data remains. */
function prepare(names) {
  mkdirSync(file("preparadas"), { recursive: true });
  const list = names.map((name) => ({ name, from: file("fotos", name), to: file("preparadas", hash(read(file("fotos", name), "a foto")) + ".jpg") }));
  const todo = list.filter((x) => !existsSync(x.to));
  if (todo.length) {
    if (process.platform !== "win32") throw Error("A preparação das fotos só funciona no Windows.");
    const script = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$jpeg = [Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object MimeType -eq 'image/jpeg'
$options = New-Object Drawing.Imaging.EncoderParameters 1
$options.Param[0] = New-Object Drawing.Imaging.EncoderParameter ([Drawing.Imaging.Encoder]::Quality), ([long]82)
$turns = @{ 2 = 'RotateNoneFlipX'; 3 = 'Rotate180FlipNone'; 4 = 'Rotate180FlipX'; 5 = 'Rotate90FlipX'; 6 = 'Rotate90FlipNone'; 7 = 'Rotate270FlipX'; 8 = 'Rotate270FlipNone' }
foreach ($x in (ConvertFrom-Json $env:MEAL_AI_PHOTOS)) {
  $image = [Drawing.Image]::FromFile($x.from)
  try {
    if ($image.PropertyIdList -contains 274) {
      $turn = $turns[[int]$image.GetPropertyItem(274).Value[0]]
      if ($turn) { $image.RotateFlip($turn) }
    }
    $scale = [Math]::Min(1.0, 1600 / [Math]::Max($image.Width, $image.Height))
    $w = [Math]::Max(1, [int]($image.Width * $scale)); $h = [Math]::Max(1, [int]($image.Height * $scale))
    $copy = New-Object Drawing.Bitmap $w, $h, ([Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $draw = [Drawing.Graphics]::FromImage($copy)
    $draw.InterpolationMode = 'HighQualityBicubic'
    $draw.DrawImage($image, 0, 0, $w, $h)
    $copy.Save($x.to, $jpeg, $options)
    $draw.Dispose(); $copy.Dispose()
  } finally { $image.Dispose() }
}`;
    // A few at a time: the list travels in an environment variable.
    for (let i = 0; i < todo.length; i += 10)
      try {
        execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", Buffer.from(script, "utf16le").toString("base64")], {
          env: { ...process.env, MEAL_AI_PHOTOS: JSON.stringify(todo.slice(i, i + 10)) },
          stdio: ["ignore", "ignore", "pipe"],
        });
      } catch {
        throw Error("Não consegui preparar as fotos " + todo.slice(i, i + 10).map((x) => x.name).join(", ") + ". Confira se abrem no Windows e se são JPG.");
      }
  }
  return new Map(
    list.map((x) => {
      const buffer = readFileSync(x.to);
      if (!cleanJpeg(buffer)) throw Error(`A foto ${x.name} ainda tem dados da câmera e não será usada.`);
      return [x.name, buffer];
    }),
  );
}

function keyOf() {
  const line = read(file("gemini.env"), "o arquivo da chave").toString("utf8").replace(/^\ufeff/, "").match(/^\s*GEMINI_API_KEY\s*=[ \t]*(.*)$/m);
  const key = line?.[1].trim().replace(/^(["'])(.*)\1$/, "$2");
  if (!key) throw Error("A chave ainda não está em " + file("gemini.env") + ".");
  if (/\s/.test(key)) throw Error("A chave tem espaços. Copie de novo.");
  return key;
}

/** The estimate comes from the server code. These values keep it away from any real environment. */
async function estimator(simulated) {
  for (const name of ["FIT_SPHERE_ENV", "GEMINI_MODEL", "GOOGLE_API_KEY", "GOOGLE_GEMINI_BASE_URL"]) delete process.env[name];
  Object.assign(process.env, {
    NODE_ENV: "test",
    FIT_SPHERE_ENV: "test",
    DATABASE_URL: "postgresql://127.0.0.1:1/unused_test",
    DIRECT_URL: "postgresql://127.0.0.1:1/unused_test",
    JWT_SECRET: randomBytes(32).toString("hex"),
    NUTRITION_AI_MODE: simulated ? "mock" : "gemini",
    GEMINI_API_KEY: simulated ? "" : keyOf(),
  });
  return import("../src/nutrition/estimate.js");
}

async function main() {
  if (!["conferir", "simular", "rodar", "relatorio"].includes(command)) return console.log(usage);
  const simulated = command === "simular" || flags.includes("--simulado");
  if (command === "rodar" && !flags.includes("--autorizo-envio"))
    throw Error("Este comando envia fotos e descrições ao Google. Para confirmar, use: rodar --autorizo-envio");

  const { cases, problems, warnings } = readCases(readSheet(read(file("refeicoes.csv"), "a planilha")), (name) => existsSync(file("fotos", name)));
  const photos = prepare(cases.map((x) => x.photo).filter(Boolean));
  const { ESTIMATE_PROMPT, askForDraft } = await estimator(simulated || command !== "rodar");
  // Other instructions mean another test.
  let plan = planOf(cases, { version: hash(ESTIMATE_PROMPT + (simulated ? "simulado" : "")), photoHash: (name) => hash(photos.get(name)) });
  const results = file(simulated ? "respostas-simuladas.jsonl" : "respostas.jsonl");
  const answers = () => (existsSync(results) ? readFileSync(results, "utf8").split("\n").filter(Boolean).map((x) => JSON.parse(x)) : []);
  const done = new Set(answers().map((x) => x.key));

  const meals = cases.filter((x) => !x.control);
  console.log(`Refeições prontas: ${meals.length} de 30. Fotos: ${meals.filter((x) => x.photo).length}. Descrições: ${meals.filter((x) => x.description).length}.`);
  for (const x of problems) console.log("CORRIGIR  " + x);
  for (const x of warnings) console.log("ATENÇÃO   " + x);
  const left = plan.filter((x) => !done.has(x.key)).length;
  if (command === "conferir") {
    console.log(`Pedidos prontos para envio: ${left}, em ${MODELS.length} modelos. Nada foi enviado.`);
    return;
  }
  const full = plan;
  if (command !== "relatorio") {
    if (problems.length) throw Error("Corrija a planilha antes de continuar. Nada foi enviado.");
    if (!meals.length) throw Error("Nenhuma refeição pronta. Nada foi enviado.");
    if (command === "rodar" && !plan.some((x) => done.has(x.key))) {
      plan = plan.filter((x) => x.id === meals[0].id && x.round === 1);
      console.log(`Primeiro envio: só a refeição ${meals[0].id}. Confira o relatório e rode de novo para continuar.`);
    }
    const byId = new Map(cases.map((x) => [x.id, x]));
    const { sent } = await run({
      plan,
      done,
      log: console.log,
      save: (row) => appendFileSync(results, JSON.stringify(row) + "\n"),
      // The free quota also has a limit per minute.
      pause: () => (simulated ? undefined : new Promise((r) => setTimeout(r, Number(process.env.MEAL_AI_PAUSE_MS ?? 5000)))),
      ask: ({ id, kind, model }, usage) => {
        const one = byId.get(id);
        return kind === "photo"
          ? askForDraft("", { buffer: photos.get(one.photo), mimetype: "image/jpeg" }, { model, usage })
          : askForDraft(one.description, undefined, { model, usage });
      },
    });
    console.log(simulated ? `${sent} pedido(s) simulados. Nada foi enviado.` : `${sent} pedido(s) enviados ao Google.`);
  }
  const report = file(simulated ? "relatorio-simulado.md" : "relatorio.md");
  writeFileSync(report, reportOf(summarize(cases, answers(), full), simulated));
  console.log("Relatório: " + report);
}

main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
