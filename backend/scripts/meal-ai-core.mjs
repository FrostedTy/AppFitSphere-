// Quality test of the meal estimate (docs/FIT_SPHERE_MEAL_AI_TEST.md). No network or files here.
import { createHash } from "node:crypto";
import { foods, gramsOf, valuesOf } from "../../frontend/src/utils/foods.ts";
import { normalize } from "../../frontend/src/utils/analysis.ts";

export const MODELS = ["gemini-3.5-flash-lite", "gemini-3.8-flash"];
// US$ per million tokens in the paid tier from 2027-01-01. Checked on 2026-12-31.
const PRICES = { "gemini-3.5-flash-lite": [0.3, 2.5], "gemini-3.8-flash": [1.5, 7.5] };
const REPEATED = ["08", "09", "10", "11", "12"];
const CONTROLS = ["C1", "C2", "C3", "C4"];
const macros = ["calories", "proteinGrams", "carbohydratesGrams", "fatGrams"];
const table = new Map(foods.map((x) => [x.id, x]));
const columns = {
  id: "refeicao",
  title: "sugestao",
  photo: "foto",
  description: "descricao",
  food: "alimento",
  code: "codigo_taco",
  grams: "gramas",
  calories: "kcal_100g",
  proteinGrams: "proteina_100g",
  carbohydratesGrams: "carboidrato_100g",
  fatGrams: "gordura_100g",
};
const labels = { photo: "Foto", text: "Descrição" };

/** Accepts what Excel saves: UTF-8 or Windows-1252, separated by ";" or ",". */
export function readSheet(buffer) {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    text = new TextDecoder("windows-1252").decode(buffer);
  }
  const separator = text.split(/\r?\n/, 1)[0].includes(";") ? ";" : ",";
  const rows = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i],
      row = rows.at(-1);
    if (quoted) {
      if (c !== '"') row[row.length - 1] += c;
      else if (text[i + 1] === '"') row[row.length - 1] += text[++i];
      else quoted = false;
    } else if (c === '"' && !row.at(-1)) quoted = true;
    else if (c === separator) row.push("");
    else if (c === "\n") rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  if (quoted) throw Error("A planilha tem aspas abertas sem fechar.");
  const head = rows.shift().map((x) => x.trim().toLowerCase());
  const missing = Object.values(columns).filter((x) => !head.includes(x));
  if (missing.length) throw Error("Faltam colunas na planilha: " + missing.join(", ") + ".");
  return rows.flatMap((cells, i) => {
    if (!cells.some((x) => x.trim())) return [];
    const row = Object.fromEntries(Object.entries(columns).map(([k, name]) => [k, (cells[head.indexOf(name)] ?? "").trim()]));
    // Spreadsheets turn "01" into "1".
    row.id = /^\d$/.test(row.id) ? "0" + row.id : row.id.toUpperCase();
    return [{ ...row, line: i + 2 }];
  });
}

const numberOf = (raw, max) => {
  if (!raw) return null;
  const n = Number(raw.replace(",", "."));
  if (!/^\d+([.,]\d+)?$/.test(raw) || n > max) throw Error("valor inválido: " + raw);
  return n;
};
function referenceOf(row) {
  const grams = gramsOf(row.grams);
  const label = Object.fromEntries(macros.map((k, i) => [k, numberOf(row[k], i ? 100 : 900)]));
  const typed = macros.some((k) => label[k] !== null);
  if (row.code && typed) throw Error("use o código da TACO ou os valores da embalagem, não os dois");
  if (!row.code) {
    if (label.calories === null) throw Error("falta o código da TACO ou as calorias por 100 g da embalagem");
    return { grams, food: { id: "label", name: row.food, ...label } };
  }
  const food = table.get(Number(row.code));
  if (!food) throw Error("código da TACO inexistente: " + row.code);
  if (food.calories === null) throw Error("a TACO não informa as calorias deste alimento; use a embalagem");
  return { grams, food };
}

/** Groups the rows by meal and says what can be sent. Untouched meals are not errors. */
export function readCases(rows, hasPhoto) {
  const cases = [],
    problems = [],
    warnings = [];
  for (const id of new Set(rows.map((x) => x.id))) {
    const mine = rows.filter((x) => x.id === id),
      control = CONTROLS.includes(id),
      first = (k) => mine.find((x) => x[k])?.[k] ?? "";
    if (!control && !/^\d\d$/.test(id)) {
      problems.push(`Linha ${mine[0].line}: número de refeição inválido "${id}".`);
      continue;
    }
    const before = problems.length,
      photo = first("photo"),
      one = { id, control, title: first("title"), photo: photo && hasPhoto(photo) ? photo : "", description: first("description"), reference: null };
    if (photo && !/^[\w-]+\.jpe?g$/i.test(photo)) problems.push(`Refeição ${id}: use uma foto JPG com nome simples, como ${id}.jpg.`);
    if (one.description.length > 2000) problems.push(`Refeição ${id}: descrição acima de 2000 caracteres.`);
    if (control) {
      cases.push(one);
      continue;
    }
    if (!one.photo && !one.description && !mine.some((x) => x.grams)) continue;
    const foodsHere = mine.filter((x) => x.food || x.code || x.grams);
    const reference = foodsHere.flatMap((row) => {
      try {
        const item = referenceOf(row);
        if (row.code && normalize(row.food) !== normalize(item.food.name))
          warnings.push(`Linha ${row.line}: está escrito "${row.food}", mas o código ${row.code} é "${item.food.name}".`);
        return [item];
      } catch (e) {
        problems.push(`Linha ${row.line} (refeição ${id}, ${row.food || "sem nome"}): ${row.grams ? e.message : "falta o peso"}`);
        return [];
      }
    });
    if (!foodsHere.length) problems.push(`Refeição ${id}: nenhum alimento.`);
    if (problems.length > before) continue;
    if (!one.photo) warnings.push(`Refeição ${id}: sem foto; só a descrição será testada.`);
    if (!one.description) warnings.push(`Refeição ${id}: sem descrição; só a foto será testada.`);
    cases.push({ ...one, reference });
  }
  return { cases: cases.sort((a, b) => a.control - b.control || a.id.localeCompare(b.id)), problems, warnings };
}

/** One entry for each request. The key changes with the input, so an old answer is never used for a new picture. */
export function planOf(cases, { photoHash, version, models = MODELS }) {
  const plan = [];
  for (const one of cases)
    for (const kind of ["photo", "text"]) {
      if (kind === "photo" ? !one.photo : !one.description || (one.control && one.id !== "C4")) continue;
      const rounds = kind === "photo" && REPEATED.includes(one.id) ? 3 : 1;
      const input = kind === "photo" ? photoHash(one.photo) : one.description;
      for (let round = 1; round <= rounds; round++)
        for (const model of models) {
          const key = createHash("sha256").update(JSON.stringify([version, model, one.id, kind, round, input])).digest("hex");
          plan.push({ key, model, id: one.id, kind, round });
        }
    }
  return plan;
}

/** A refusal or a lost connection says nothing about quality, so it is not recorded and stops the model. */
export function stopReason(error) {
  const cause = error?.cause ?? error,
    status = cause?.status;
  if (status === 429) return "a cota do Google acabou por agora. Rode de novo mais tarde; o que já foi feito não se repete";
  if (status === 402) return "o Google informou falta de crédito";
  if (status === 401 || status === 403) return "o Google recusou a chave";
  if (status >= 400 && status < 500) return "o Google recusou o pedido (" + status + ")";
  if (cause?.constructor?.name === "APIConnectionError") return "sem conexão com o Google";
  return "";
}

/** Sends one at a time and saves each answer at once. Nothing is repeated, not even a failure. */
export async function run({ plan, done, ask, save, log = () => {}, pause = async () => {}, now = Date.now }) {
  const stopped = new Map(),
    failures = new Map();
  let sent = 0;
  for (const entry of plan) {
    if (done.has(entry.key) || stopped.has(entry.model)) continue;
    if (sent) await pause();
    const at = now();
    let usage = null,
      result;
    sent++;
    try {
      result = { items: await ask(entry, (x) => (usage = x ?? null)), error: null };
      failures.set(entry.model, 0);
    } catch (e) {
      const reason = stopReason(e);
      if (reason) {
        stopped.set(entry.model, reason);
        log(`${entry.model} parou: ${reason}.`);
        continue;
      }
      result = { items: null, error: String(e?.cause?.message ?? e?.message ?? "falha").slice(0, 200) };
      const count = (failures.get(entry.model) ?? 0) + 1;
      failures.set(entry.model, count);
      if (count === 3) stopped.set(entry.model, "3 falhas seguidas");
    }
    const row = { ...entry, at: new Date(at).toISOString(), ms: now() - at, usage, ...result };
    save(row);
    done.add(entry.key);
    log(`${entry.id} ${labels[entry.kind].toLowerCase()} ${entry.model}: ${row.error ? "falhou" : row.items.length + " alimento(s)"} em ${(row.ms / 1000).toFixed(1)} s`);
    if (failures.get(entry.model) === 3) log(`${entry.model} parou: 3 falhas seguidas.`);
  }
  return { sent, stopped };
}

const median = (list) => {
  if (!list.length) return null;
  const x = [...list].sort((a, b) => a - b),
    half = x.length >> 1;
  return x.length % 2 ? x[half] : (x[half - 1] + x[half]) / 2;
};
const sum = (list) => list.reduce((a, b) => a + b, 0);
const spentOn = (row) => {
  if (!row.usage) return null;
  const input = row.usage.total_input_tokens ?? 0;
  // Thinking is charged as output.
  const output = Math.max((row.usage.total_output_tokens ?? 0) + (row.usage.total_thought_tokens ?? 0), (row.usage.total_tokens ?? 0) - input);
  const [inPrice, outPrice] = PRICES[row.model] ?? [0, 0];
  return { input, output, cost: (input * inPrice + output * outPrice) / 1e6 };
};
const totalsOf = (items) => (items.every((x) => x.grams !== null) ? valuesOf(items.map((x) => ({ grams: x.grams, food: x }))) : null);

const plain = new Set("de da do com sem e em a o ao tipo cozido cozida cru crua frito frita grelhado grelhada assado assada branco branca inteiro inteira file sal agua natural forma".split(" "));
const wordsOf = (name) =>
  normalize(name)
    .split(/[^a-z0-9]+/)
    .filter((x) => x.length > 2 && !plain.has(x))
    .map((x) => x.replace(/s$/, "").replace(/[ao]$/, ""));
/** Only a hint for the reader: the same food can have very different names. */
export function compareNames(reference, items) {
  const left = items.map((x) => ({ name: x.name, words: wordsOf(x.name) }));
  const missing = reference.filter(({ food }) => {
    const words = wordsOf(food.name),
      at = left.findIndex((x) => x.words.some((w) => words.includes(w)));
    if (at >= 0) left.splice(at, 1);
    return at < 0;
  });
  return { missing: missing.map((x) => x.food.name), extra: left.map((x) => x.name) };
}

export function controlPassed(id, items) {
  if (!items) return false;
  if (id !== "C3") return !items.length;
  return items.length > 0 && !items.some((x) => wordsOf(x.name).includes("arroz"));
}

/** Numbers of one model with one kind of input. Only the first answer to each meal counts. */
function score(rows, cases) {
  const byId = new Map(cases.map((x) => [x.id, x]));
  const meals = rows
    .filter((x) => x.round === 1 && byId.get(x.id)?.reference)
    .map((row) => {
      const one = byId.get(row.id),
        real = valuesOf(one.reference),
        weight = sum(one.reference.map((x) => x.grams)),
        totals = row.items?.length ? totalsOf(row.items) : null;
      const guessed = row.items?.length && row.items.every((x) => x.grams !== null) ? sum(row.items.map((x) => x.grams)) : null;
      const calories = totals?.calories ?? null;
      const relative = (a, b) => (a === null || !b ? null : (a - b) / b);
      return {
        id: row.id,
        row,
        reference: one.reference,
        real,
        totals,
        weight,
        guessed,
        off: relative(calories, real.calories),
        weightOff: relative(guessed, weight),
        densityOff: calories === null || !guessed ? null : relative(calories / guessed, real.calories / weight),
        names: compareNames(one.reference, row.items ?? []),
      };
    });
  const known = meals.filter((x) => x.off !== null),
    size = (k) => median(known.map((x) => Math.abs(x[k])).filter(Number.isFinite));
  const grams = (k) =>
    median(meals.filter((x) => x.totals && x.totals[k] !== null && x.real[k] !== null).map((x) => Math.abs(x.totals[k] - x.real[k])));
  return {
    meals,
    answered: meals.length,
    failures: meals.filter((x) => x.row.error).length,
    noTotal: meals.filter((x) => !x.row.error && x.off === null).length,
    error: size("off"),
    weightError: size("weightOff"),
    densityError: size("densityOff"),
    far: known.filter((x) => Math.abs(x.off) > 0.5).length,
    trend: known.length ? sum(known.map((x) => x.totals.calories)) / sum(known.map((x) => x.real.calories)) - 1 : null,
    protein: grams("proteinGrams"),
    carbohydrates: grams("carbohydratesGrams"),
    fat: grams("fatGrams"),
  };
}
const NEEDED = 30;
/** Proposed limits, to be confirmed by the owner before the first real request. */
const criteria = [
  ["Erro mediano das calorias", "até 25%", (x) => x.error, (v) => v <= 0.25, "percent"],
  ["Refeições com erro acima de 50%", "até 3", (x) => x.far, (v) => v <= 3],
  ["Tendência geral", "até 15%", (x) => x.trend, (v) => Math.abs(v) <= 0.15, "signed"],
  ["Erro mediano de proteína", "até 8 g", (x) => x.protein, (v) => v <= 8, "grams"],
  ["Erro mediano de carboidrato", "até 15 g", (x) => x.carbohydrates, (v) => v <= 15, "grams"],
  ["Erro mediano de gordura", "até 8 g", (x) => x.fat, (v) => v <= 8, "grams"],
  ["Refeições sem total de calorias", "até 3", (x) => x.noTotal, (v) => v <= 3],
  ["Falhas", "até 1", (x) => x.failures, (v) => v <= 1],
];

export function summarize(cases, results, plan) {
  const wanted = new Set(plan.map((x) => x.key)),
    rows = results.filter((x) => wanted.has(x.key));
  return MODELS.map((model) => {
    const mine = rows.filter((x) => x.model === model);
    const kinds = Object.fromEntries(["photo", "text"].map((kind) => [kind, score(mine.filter((x) => x.kind === kind), cases)]));
    const repeated = REPEATED.flatMap((id) => {
      const list = mine.filter((x) => x.id === id && x.kind === "photo").map((x) => (x.items?.length ? (totalsOf(x.items)?.calories ?? null) : null));
      if (list.length < 3 || list.some((x) => !x)) return [];
      return [(Math.max(...list) - Math.min(...list)) / (sum(list) / list.length)];
    });
    const times = mine.map((x) => x.ms).sort((a, b) => a - b),
      spent = mine.map(spentOn).filter(Boolean);
    return {
      model,
      kinds,
      sent: mine.length,
      planned: plan.filter((x) => x.model === model).length,
      spread: median(repeated),
      // Nine of ten requests were at least this fast.
      p90: times.length ? times[Math.ceil(times.length * 0.9) - 1] : null,
      cost: sum(spent.map((x) => x.cost)),
      output: median(spent.map((x) => x.output)),
      measured: spent.length,
      controls: CONTROLS.map((id) => {
        const row = mine.find((x) => x.id === id);
        return { id, passed: row ? controlPassed(id, row.items) : null };
      }),
    };
  });
}

/** What the measured numbers say. Names of foods are checked by a person, so this never approves by itself. */
export function verdictOf(x, kind) {
  const it = x.kinds[kind];
  const failed = criteria.filter(([, , value, ok]) => value(it) !== null && !ok(value(it)));
  if (it.answered < NEEDED || x.controls.some((c) => c.passed === null)) return "Parcial";
  return failed.length || x.p90 > 20000 || x.controls.some((c) => !c.passed) || it.error === null ? "Não passa" : "Passa nos números";
}

const comma = (n, digits) => n.toFixed(digits).replace(".", ",");
const shown = {
  percent: (v) => comma(v * 100, 0) + "%",
  signed: (v) => (v > 0 ? "+" : "") + comma(v * 100, 0) + "%",
  grams: (v) => comma(v, 1) + " g",
};
const print = (value, format) => (value === null || value === undefined ? "—" : shown[format] ? shown[format](value) : String(value));
const cell = (x) => String(x).replace(/[|\r\n]+/g, " ");
const listed = (items) =>
  items?.length ? items.map((x) => `${cell(x.name ?? x.food.name)} ${x.grams === null ? "(sem peso)" : comma(x.grams, 0) + " g"}`).join("; ") : "nada";

export function reportOf(summary, simulated) {
  const out = ["# Resultado do teste da IA de refeições", ""];
  if (simulated) out.push("**SIMULAÇÃO. A IA não foi chamada e estes números não medem qualidade.**", "");
  out.push("Contém suas refeições. Não enviar ao GitHub.", "");
  for (const x of summary) {
    const both = [x.kinds.photo, x.kinds.text];
    out.push(`## ${x.model}`, "", `Pedidos respondidos: ${x.sent} de ${x.planned} prontos para envio.`, "");
    out.push("| Medida | Limite proposto | Foto | Descrição |", "| --- | --- | --- | --- |");
    out.push(`| Refeições avaliadas | ${NEEDED} | ${both.map((k) => k.answered).join(" | ")} |`);
    for (const [name, limit, value, ok, format] of criteria)
      out.push(`| ${name} | ${limit} | ${both.map((k) => (k.answered && value(k) !== null ? print(value(k), format) + (ok(value(k)) ? "" : " ✗") : "—")).join(" | ")} |`);
    out.push(`| Erro mediano do peso total | só informa | ${both.map((k) => print(k.weightError, "percent")).join(" | ")} |`);
    out.push(`| Erro mediano das calorias por 100 g | só informa | ${both.map((k) => print(k.densityError, "percent")).join(" | ")} |`);
    out.push(`| **Situação** | | ${["photo", "text"].map((k) => "**" + verdictOf(x, k) + "**").join(" | ")} |`, "");
    out.push(`- Tempo em 9 de cada 10 pedidos: ${x.p90 === null ? "—" : "até " + comma(x.p90 / 1000, 1) + " s"} (limite proposto: 20 s).`);
    out.push(`- Variação ao repetir a mesma foto: ${print(x.spread, "percent")}.`);
    out.push(
      x.measured
        ? `- Custo na cota paga: US$ ${comma(x.cost, 4)} em ${x.measured} pedidos; resposta mediana de ${Math.round(x.output)} tokens. Na cota gratuita, sem cobrança por token.`
        : "- Custo: o Google não informou tokens.",
    );
    out.push(`- Controles: ${x.controls.map((c) => c.id + " " + (c.passed === null ? "não enviado" : c.passed ? "passou" : "FALHOU")).join(", ")}.`, "");
  }
  out.push("## Alimentos, para conferir à mão", "", "A comparação de nomes é só uma pista. Um esquecimento ou uma invenção só conta depois que uma pessoa confirmar.", "");
  for (const x of summary)
    for (const kind of ["photo", "text"]) {
      const { meals } = x.kinds[kind];
      if (!meals.length) continue;
      out.push(`### ${labels[kind]}, ${x.model}`, "", "| Refeição | Pesado | IA | kcal pesado e IA | Talvez esquecido | Talvez inventado |", "| --- | --- | --- | --- | --- | --- |");
      for (const m of meals)
        out.push(
          `| ${m.id} | ${listed(m.reference)} | ${m.row.error ? "falhou" : listed(m.row.items)} | ${m.real.calories} e ${m.totals?.calories ?? "—"} | ${m.names.missing.map(cell).join("; ") || "—"} | ${m.names.extra.map(cell).join("; ") || "—"} |`,
        );
      out.push("");
    }
  return out.join("\n");
}

/** Only a picture without place, date or phone model may be sent. */
export function cleanJpeg(buffer) {
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return false;
  for (let at = 2; at + 4 <= buffer.length; ) {
    if (buffer[at] !== 0xff) return false;
    const marker = buffer[at + 1];
    if (marker === 0xda) return true;
    // APP1 to APP15 and comments. APP0 only has the size of the dots.
    if ((marker >= 0xe1 && marker <= 0xef) || marker === 0xfe) return false;
    at += 2 + buffer.readUInt16BE(at + 2);
  }
  return false;
}
