import { Platform } from "react-native";
import { apiRequest } from "./api";
import type { MealPhoto } from "./meal-photo";
import { kinds, type Meal, type Remote } from "../utils/meals";
import { places, type Item, type Request } from "../utils/pantry";
import { partUnits, type Recipe, type Request as RecipeRequest } from "../utils/recipes";
import type { Planned, Request as MenuRequest } from "../utils/menu";
import { isProduct, type Lookup } from "../utils/barcode";
import { validEstimate, type Estimate } from "../utils/estimate";

/** A draft from the AI. The server stores neither the content nor the answer. */
export async function estimateMeal(
  token: string,
  { description, photo }: { description: string; photo: MealPhoto | null },
): Promise<Estimate> {
  const text = description.trim();
  let body: FormData | { description: string } = { description: text };
  if (photo) {
    body = new FormData();
    if (text) body.append("description", text);
    // The original name may carry the date, so every photo goes with the same one.
    const name = "refeicao.jpg";
    if (Platform.OS === "web") body.append("image", await (await fetch(photo.uri)).blob(), name);
    else body.append("image", { uri: photo.uri, name, type: "image/jpeg" } as unknown as Blob);
  }
  const data = await apiRequest<Estimate>("/api/v1/nutrition/estimate", { method: "POST", token, body });
  if (!validEstimate(data)) throw Error("O servidor retornou uma estimativa inválida.");
  return data;
}

// The app decides where its local days begin, so the period goes as instants.
export async function readDiary(token: string, { from, to }: { from: string; to: string }): Promise<Remote> {
  const data = await apiRequest<Remote>(
    "/api/v1/nutrition/diary?from=" + encodeURIComponent(from) + "&to=" + encodeURIComponent(to),
    { token },
  );
  const valid = (x: Pick<Meal, "id" | "consumedAt">) => typeof x?.id === "string" && Number.isFinite(Date.parse(x.consumedAt));
  if (!Array.isArray(data.meals) || !Array.isArray(data.favorites) || !data.meals.every(valid) ||
      !Array.isArray(data.water) || !data.water.every(valid) || !data.goals ||
      // Absent in servers that do not know these features yet.
      (data.completeDays !== undefined && !Array.isArray(data.completeDays)) ||
      (data.avoid !== undefined && !Array.isArray(data.avoid)))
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

export async function readPantry(token: string): Promise<{ items: Item[] }> {
  const data = await apiRequest<{ items: Item[] }>("/api/v1/nutrition/pantry", { token });
  if (!Array.isArray(data.items) ||
      !data.items.every((x) => typeof x?.id === "string" && typeof x.name === "string" &&
        (x.place === null ? x.state === "buy" || x.state === "cart" : x.place in places) && Number.isFinite(Date.parse(x.at))))
    throw new Error("O servidor retornou uma lista inválida.");
  return data;
}
export const sendPantry = (token: string, body: Request, idempotencyKey: string) =>
  apiRequest<{ id: string; action: string }>("/api/v1/nutrition/pantry", { token, body, method: "PUT", idempotencyKey });

const partUnit = new Set<string | null>([null, ...partUnits.map(([k]) => k)]);
export async function readRecipes(token: string): Promise<{ items: Recipe[] }> {
  const data = await apiRequest<{ items: Recipe[] }>("/api/v1/nutrition/recipes", { token });
  if (!Array.isArray(data.items) ||
      !data.items.every((x) => typeof x?.id === "string" && typeof x.rev === "string" && typeof x.name === "string" && x.servings > 0 &&
        Array.isArray(x.ingredients) && x.ingredients.every((y) => typeof y?.name === "string" && partUnit.has(y.unit))))
    throw new Error("O servidor retornou receitas inválidas.");
  return data;
}
export const sendRecipe = (token: string, body: RecipeRequest, idempotencyKey: string) =>
  apiRequest<{ id: string; action: string; conflict?: boolean }>("/api/v1/nutrition/recipes", { token, body, method: "PUT", idempotencyKey });

export async function readMenu(token: string): Promise<{ items: Planned[] }> {
  const data = await apiRequest<{ items: Planned[] }>("/api/v1/nutrition/menu", { token });
  if (!Array.isArray(data.items) ||
      !data.items.every((x) => typeof x?.id === "string" && typeof x.name === "string" && /^\d{4}-\d\d-\d\d$/.test(x.day) && x.meal in kinds &&
        Number.isFinite(Date.parse(x.at)) && (!x.recipeId || (typeof x.portions === "number" && typeof x.cook === "number"))))
    throw new Error("O servidor retornou uma semana inválida.");
  return data;
}
export const sendMenu = (token: string, body: MenuRequest, idempotencyKey: string) =>
  apiRequest<{ id: string; action: string }>("/api/v1/nutrition/menu", { token, body, method: "PUT", idempotencyKey });

export const sendDiary = (token: string, body: unknown, idempotencyKey: string) =>
  apiRequest<{ id: string; action: string }>("/api/v1/nutrition/diary", {
    token,
    body,
    method: "PUT",
    idempotencyKey,
  });
