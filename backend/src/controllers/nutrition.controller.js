import { z } from "zod";
import { asyncHandler, HttpError, parseOrThrow, uuidSchema } from "../lib/http.js";
import { env } from "../config/env.js";
import prisma from "../lib/prisma.js";
import { askForDraft, reserveEstimate } from "../nutrition/estimate.js";

const historyQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  timeZone: z.string().trim().min(1).max(100).optional()
}).strict();

function httpError(status, message) { return new HttpError(status, message); }

function localDateAt(instant, timeZone) {
  const fields = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(instant).map(({ type, value }) => [type, value]));
  return `${fields.year}-${fields.month}-${fields.day}`;
}

function nextDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

// Resolve meia-noite no calendário do usuário para UTC sem assumir um offset fixo.
function localMidnightToUtc(date, timeZone) {
  const [year, month, day] = date.split("-").map(Number);
  const target = Date.UTC(year, month - 1, day);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  let candidate = target;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const fields = Object.fromEntries(formatter.formatToParts(new Date(candidate)).map(({ type, value }) => [type, value]));
    const localEpoch = Date.UTC(
      Number(fields.year), Number(fields.month) - 1, Number(fields.day),
      Number(fields.hour), Number(fields.minute), Number(fields.second)
    );
    const delta = target - localEpoch;
    candidate += delta;
    if (delta === 0) break;
  }
  return new Date(candidate);
}

const labels = {
  calories: "calorias",
  proteinGrams: "proteína",
  carbohydratesGrams: "carboidratos",
  fatGrams: "gorduras"
};

// Installed versions refuse the whole day if a source is unknown or a number is missing. They still
// receive TEXT and a number, and the text itself says which values were never informed.
function serializeMeal(meal) {
  const missing = Object.keys(labels).filter((key) => meal[key] === null).map((key) => labels[key]);
  return {
    id: meal.id,
    source: meal.source === "IMAGE" ? "IMAGE" : "TEXT",
    description: missing.length
      ? `(Não informado: ${missing.join(", ")}) ${meal.description ?? "Refeição"}`
      : meal.description,
    calories: Number(meal.calories),
    proteinGrams: Number(meal.proteinGrams),
    carbohydratesGrams: Number(meal.carbohydratesGrams),
    fatGrams: Number(meal.fatGrams),
    consumedAt: meal.consumedAt.toISOString(),
    createdAt: meal.createdAt.toISOString()
  };
}

/** GET /api/v1/nutrition/history?date=YYYY-MM-DD&timeZone=America/Sao_Paulo */
export async function getDailyMealHistory(req, res, next) {
  try {
    const query = historyQuerySchema.safeParse(req.query);
    if (!query.success) throw httpError(400, "Data ou fuso horário inválido.", query.error.issues);

    const timeZone = query.data.timeZone || "UTC";
    try {
      new Intl.DateTimeFormat("en-US", { timeZone });
    } catch {
      throw httpError(400, "Fuso horário IANA inválido.");
    }

    const date = query.data.date || localDateAt(new Date(), timeZone);
    const [year, month, day] = date.split("-").map(Number);
    if (new Date(Date.UTC(year, month - 1, day)).toISOString().slice(0, 10) !== date) {
      throw httpError(400, "A data deve ser uma data válida no formato YYYY-MM-DD.");
    }

    const [start, end] = [date, nextDate(date)].map((dayKey) => localMidnightToUtc(dayKey, timeZone));
    const records = await prisma.meal.findMany({
      where: { userId: req.auth.userId, consumedAt: { gte: start, lt: end } },
      orderBy: [{ consumedAt: "desc" }, { createdAt: "desc" }]
    });
    const meals = records.map(serializeMeal);
    const summary = meals.reduce((total, meal) => ({
      mealCount: total.mealCount + 1,
      calories: total.calories + meal.calories,
      proteinGrams: total.proteinGrams + meal.proteinGrams,
      carbohydratesGrams: total.carbohydratesGrams + meal.carbohydratesGrams,
      fatGrams: total.fatGrams + meal.fatGrams
    }), { mealCount: 0, calories: 0, proteinGrams: 0, carbohydratesGrams: 0, fatGrams: 0 });

    for (const key of ["calories", "proteinGrams", "carbohydratesGrams", "fatGrams"]) {
      summary[key] = Number(summary[key].toFixed(2));
    }
    return res.status(200).json({ date, timeZone, summary, meals });
  } catch (error) {
    return next(error);
  }
}

/** DELETE /api/v1/nutrition/meals/:id */
export const deleteMeal = asyncHandler(async (req, res) => {
  const id = parseOrThrow(uuidSchema, req.params.id, "Refeição inválida.");
  const { count } = await prisma.meal.deleteMany({ where: { id, userId: req.auth.userId } });
  if (!count) throw new HttpError(404, "Refeição não encontrada.");
  res.sendStatus(204);
});

const estimateBody = z.object({ description: z.string().max(5000).optional() }).strict();
async function draft(req) {
  const description = parseOrThrow(estimateBody, req.body ?? {}, "Descrição inválida.").description?.trim() ?? "";
  if (!description && !req.file) throw httpError(400, "Informe uma descrição ou envie uma imagem no campo image.");
  if (env.NUTRITION_AI_MODE !== "mock" && !env.GEMINI_API_KEY) throw httpError(503, "Análise indisponível.");
  const { left } = await reserveEstimate(req.auth.userId);
  return { description, left, items: await askForDraft(description, req.file) };
}

/**
 * POST /api/v1/nutrition/estimate
 *
 * JSON with "description" or multipart with "image" and an optional "description". Returns a draft and stores
 * neither the content nor the answer. The meal is saved by the diary, after the person reviews it.
 */
export const estimateMeal = asyncHandler(async (req, res) => {
  const { items, left } = await draft(req);
  res.json({ items, left, simulated: env.NUTRITION_AI_MODE === "mock" });
});

/** POST /api/v1/nutrition/analyze. Kept for installed versions, which expect four totals already saved. */
export const analyzeMeal = asyncHandler(async (req, res) => {
  const { description, items } = await draft(req);
  // That format has no way to say "unknown", so an incomplete estimate is refused instead of becoming zero.
  const total = (key) => items.reduce((sum, x) => sum + (x[key] * x.grams) / 100, 0);
  const complete = items.filter((x) => x.grams !== null && Object.keys(labels).every((k) => x[k] !== null));
  if (env.NUTRITION_AI_MODE === "mock") items.splice(0, items.length, ...complete);
  else if (!items.length || complete.length < items.length) throw httpError(502, "Estimativa incompleta.");
  const mock = env.NUTRITION_AI_MODE === "mock";
  const meal = await prisma.meal.create({
    data: {
      userId: req.auth.userId,
      source: req.file ? "IMAGE" : "TEXT",
      description: mock ? "[E2E MOCK] " + (description || "análise de foto de teste") : description || null,
      ...Object.fromEntries(Object.keys(labels).map((k) => [k, Number(total(k).toFixed(2))])),
    },
  });
  res.status(201).json({ ...serializeMeal(meal), analysisMode: env.NUTRITION_AI_MODE });
});
