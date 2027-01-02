import { randomUUID } from "expo-crypto";
import { apiRequest } from "./api";
import { isAnswer, type Answer, type Intent } from "../utils/adjust";
import { retryKeys } from "../utils/plans";

const url = "/api/v1/nutrition/adjustment";
// Same reference as the server: minutes from local time to UTC.
const offset = () => new Date().getTimezoneOffset();

export async function readAdjustment(token: string, intent?: Intent): Promise<Answer> {
  const data = await apiRequest<Answer>(url + "?offset=" + offset() + (intent ? "&intent=" + intent : ""), { token });
  if (!isAnswer(data)) throw Error("O servidor retornou uma resposta inválida.");
  return data;
}

type Change =
  | { action: "accept"; intent: Intent; before: number; suggested: number; calories: number }
  | { action: "undo"; id: string };
/** A lost reply is repeated with the same body and key, so the goal changes only once. */
export function adjustmentSender(owner: string, token: string) {
  const retry = retryKeys(randomUUID),
    bodies = new Map<string, object>();
  return async (change: Change) => {
    const mark = JSON.stringify(change);
    const body = bodies.get(mark) ?? {
      id: randomUUID(),
      ...change,
      ...(change.action === "accept" ? { offset: offset() } : {}),
      owner,
      salt: randomUUID(),
    };
    bodies.set(mark, body);
    try {
      await retry(url, body, (idempotencyKey) => apiRequest(url, { token, method: "PUT", body, idempotencyKey }));
      bodies.delete(mark);
    } catch (e) {
      // Refused by the server, so nothing was applied. Without an answer it may have been.
      const { status } = e as { status?: number };
      if (status && status < 500) bodies.delete(mark);
      throw e;
    }
  };
}
