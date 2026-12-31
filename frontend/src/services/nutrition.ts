import { Platform } from "react-native";
import { API_BASE_URL, apiRequest } from "./api";
import type { MealPhoto } from "./meal-photo";
import type { MealHistoryItem } from "../types/nutrition";
import type { Meal, Remote } from "../utils/meals";
import { isProduct, type Lookup } from "../utils/barcode";

export type AnalyzeNutritionInput = {
  description: string;
  photo?: MealPhoto | null;
};

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function validateMeal(payload: unknown): MealHistoryItem {
  if (!payload || typeof payload !== "object") {
    throw new Error("O servidor não retornou a refeição salva.");
  }
  const value = payload as Partial<MealHistoryItem>;
  if (
    typeof value.id !== "string" ||
    (value.source !== "TEXT" && value.source !== "IMAGE") ||
    (value.analysisMode !== undefined && value.analysisMode !== "gemini" && value.analysisMode !== "mock") ||
    !(value.description === null || typeof value.description === "string") ||
    !isNonNegativeNumber(value.calories) ||
    !isNonNegativeNumber(value.proteinGrams) ||
    !isNonNegativeNumber(value.carbohydratesGrams) ||
    !isNonNegativeNumber(value.fatGrams) ||
    typeof value.consumedAt !== "string" ||
    typeof value.createdAt !== "string"
  ) {
    throw new Error("O servidor retornou dados inválidos para a refeição salva.");
  }
  return value as MealHistoryItem;
}

async function sendImage(token: string, input: AnalyzeNutritionInput): Promise<MealHistoryItem> {
  if (!API_BASE_URL) {
    throw new Error("EXPO_PUBLIC_API_URL não foi configurada para este build. Defina a URL HTTPS da API no ambiente EAS.");
  }

  const body = new FormData();
  if (input.description.trim()) body.append("description", input.description.trim());

  const photo = input.photo!;
  // The original name may carry the date, so every photo goes with the same one.
  const fileName = "refeicao.jpg";
  const mimeType = "image/jpeg";

  if (Platform.OS === "web") {
    let imageResponse: Response;
    try {
      imageResponse = await fetch(photo.uri);
    } catch {
      throw new Error("Não foi possível ler a foto selecionada.");
    }
    if (!imageResponse.ok) throw new Error("Não foi possível ler a foto selecionada.");
    const imageBlob = await imageResponse.blob();
    body.append("image", imageBlob, fileName);
  } else {
    body.append("image", {
      uri: photo.uri,
      name: fileName,
      type: mimeType
    } as unknown as Blob);
  }

  return validateMeal(await apiRequest("/api/v1/nutrition/analyze",{method:"POST",token,body}));
}

export function analyzeNutrition(token: string, input: AnalyzeNutritionInput): Promise<MealHistoryItem> {
  if (input.photo) return sendImage(token, input);
  return apiRequest<unknown>("/api/v1/nutrition/analyze", {
    method: "POST",
    token,
    body: { description: input.description.trim() }
  }).then(validateMeal);
}

// The app decides where its local days begin, so the period goes as instants.
export async function readDiary(token: string, { from, to }: { from: string; to: string }): Promise<Remote> {
  const data = await apiRequest<Remote>(
    "/api/v1/nutrition/diary?from=" + encodeURIComponent(from) + "&to=" + encodeURIComponent(to),
    { token },
  );
  const valid = (x: Pick<Meal, "id" | "consumedAt">) => typeof x?.id === "string" && Number.isFinite(Date.parse(x.consumedAt));
  if (!Array.isArray(data.meals) || !Array.isArray(data.favorites) || !data.meals.every(valid) ||
      !Array.isArray(data.water) || !data.water.every(valid) || !data.goals)
    throw new Error("O servidor retornou um diário inválido.");
  return data;
}

/** Our server asks Open Food Facts, so that service never sees the person or the device. */
export async function readBarcode(token: string, code: string): Promise<Lookup> {
  const data = await apiRequest<Lookup>("/api/v1/nutrition/barcode/" + encodeURIComponent(code), { token });
  if (data.status === "found" ? !isProduct(data.product) : !["not_found", "store", "busy"].includes(data.status))
    return { status: "unavailable" };
  return data;
}

export const sendDiary = (token: string, body: unknown, idempotencyKey: string) =>
  apiRequest<{ id: string; action: string }>("/api/v1/nutrition/diary", {
    token,
    body,
    method: "PUT",
    idempotencyKey,
  });
