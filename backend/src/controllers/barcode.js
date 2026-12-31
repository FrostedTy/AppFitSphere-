import { z } from "zod";
import { env } from "../config/env.js";
import { asyncHandler, parseOrThrow } from "../lib/http.js";

// The version is pinned: from 3.5 on, the service publishes nutrition facts in another structure.
const SERVICE = "https://world.openfoodfacts.org/api/v3.4/product/";
const FIELDS = "product_name,product_name_pt,brands,product_quantity_unit,serving_quantity,serving_quantity_unit,nutriments";
const HOUR = 3600000;
const LIMIT = 2000;
// The service accepts 15 readings a minute from each address, and every person here shares ours.
const PER_MINUTE = 12;

/** EAN-8, UPC-A, EAN-13 or GTIN-14 with a valid check digit. */
export function validBarcode(code) {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  const digits = [...code].reverse().map(Number);
  return digits.reduce((sum, x, i) => sum + x * (i % 2 ? 3 : 1), 0) % 10 === 0;
}
// Codes that each store creates for its own scales. The same number is another product elsewhere.
export const storeCode = (code) =>
  code.length === 8 ? /^[02]/.test(code) : /^0?2/.test(code.padStart(14, "0").slice(1));

const clean = (x, max) =>
  typeof x === "string" ? x.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim() : "";
// Anyone can edit the database. An impossible value is treated as missing, never as zero.
const per100 = (nutriments, key, max) => {
  const value = nutriments?.[key + "_100g"];
  return typeof value === "number" && value >= 0 && value <= max ? Math.round(value * 10) / 10 : null;
};
export function productOf(code, data) {
  const nutriments = data.nutriments,
    unit = data.product_quantity_unit === "ml" || data.serving_quantity_unit === "ml" ? "ml" : "g",
    serving = Math.round(Number(data.serving_quantity) * 10) / 10,
    name = clean(data.product_name_pt, 120) || clean(data.product_name, 120) || "Produto " + code,
    brand = clean(String(data.brands ?? "").split(",")[0], 60);
  return {
    code,
    name: brand && !name.toLowerCase().includes(brand.toLowerCase()) ? name + ", " + brand : name,
    unit,
    serving: serving > 0 && serving <= 5000 ? serving : null,
    calories: per100(nutriments, "energy-kcal", 900),
    proteinGrams: per100(nutriments, "proteins", 100),
    carbohydratesGrams: per100(nutriments, "carbohydrates", 100),
    fatGrams: per100(nutriments, "fat", 100),
  };
}

const cache = new Map();
let sent = [];
async function ask(code) {
  const now = Date.now();
  sent = sent.filter((x) => x > now - 60000);
  if (sent.length >= PER_MINUTE) return { status: "busy" };
  sent.push(now);
  try {
    // Only the number leaves this server. Nothing about the person goes with it.
    const response = await fetch(SERVICE + code + "?fields=" + FIELDS, {
      headers: { "User-Agent": "FitSphere/1.0 (" + env.FOOD_DATA_CONTACT + ")", Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 404) {
      const body = await response.json();
      return { status: body?.result?.id === "product_not_found" ? "not_found" : "unavailable" };
    }
    if (!response.ok) return { status: "unavailable" };
    const { product } = await response.json();
    return product && typeof product === "object"
      ? { status: "found", product: productOf(code, product) }
      : { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
}
export async function lookup(code) {
  if (storeCode(code)) return { status: "store" };
  const old = cache.get(code);
  if (old && old.until > Date.now()) return old.answer;
  // The promise is kept, so two people reading the same package make a single request.
  const entry = { answer: ask(code), until: Infinity };
  cache.delete(code);
  cache.set(code, entry);
  if (cache.size > LIMIT) cache.delete(cache.keys().next().value);
  const { status } = await entry.answer;
  if (status === "found") entry.until = Date.now() + 24 * HOUR;
  else if (status === "not_found") entry.until = Date.now() + HOUR;
  else if (cache.get(code) === entry) cache.delete(code);
  return entry.answer;
}

const params = z.object({ code: z.string().refine(validBarcode) });
/** GET /api/v1/nutrition/barcode/:code */
export const readBarcode = asyncHandler(async (req, res) => {
  const { code } = parseOrThrow(params, req.params, "Código de barras inválido.");
  res.json(env.FOOD_DATA_CONTACT ? await lookup(code) : { status: "unavailable" });
});
