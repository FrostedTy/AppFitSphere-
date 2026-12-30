import { randomUUID } from "expo-crypto";
import { apiRequest } from "./api";
import { consents, type Consent, type Purpose } from "../utils/consents";

const url = "/api/v1/consents";
export async function loadConsent(purpose: Purpose, token: string): Promise<Consent | null> {
  const { items } = await apiRequest<{ items: { purpose: string; version: number; acceptedAt: string }[] }>(url, {
    token,
  });
  const row = items.find((x) => x.purpose === purpose);
  return row ? { version: row.version, at: row.acceptedAt } : null;
}
// Meal analysis only works online, so its decision is sent at once. Measurements use the offline queue.
export async function decideMealAi(accept: boolean, owner: string, token: string): Promise<Consent | null> {
  const at = new Date().toISOString(),
    { version } = consents.meal_ai;
  const body = { id: randomUUID(), owner, purpose: "meal_ai", at };
  await apiRequest(url, {
    token,
    method: "PUT",
    body: accept ? { ...body, action: "accept", version } : { ...body, action: "revoke", erase: false },
  });
  return loadConsent("meal_ai", token);
}
