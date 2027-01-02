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
// These features only work online, so the decision is sent at once. Measurements use the offline queue.
export async function decideOnline(
  purpose: "meal_ai" | "calories",
  accept: boolean,
  owner: string,
  token: string,
  erase = false,
): Promise<void> {
  const at = new Date().toISOString(),
    { version } = consents[purpose];
  const body = { id: randomUUID(), owner, purpose, at };
  await apiRequest(url, {
    token,
    method: "PUT",
    body: accept ? { ...body, action: "accept", version } : { ...body, action: "revoke", erase },
  });
}
export async function decideMealAi(accept: boolean, owner: string, token: string): Promise<Consent | null> {
  await decideOnline("meal_ai", accept, owner, token);
  return loadConsent("meal_ai", token);
}
