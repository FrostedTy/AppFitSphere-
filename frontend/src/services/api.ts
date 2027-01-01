import NetInfo from "@react-native-community/netinfo";
import { betaHealth } from "./beta-health.cjs";
import { acceptsFile, isDedicatedOrigin } from "./target.cjs";
import { approvedOrigin } from "../../homologation.json";
import { Platform } from "react-native";
import { randomUUID } from "expo-crypto";
import { createSessionStore, ApiError } from "./session";
import { readTokens, writeTokens } from "./token-storage";
import type { AuthResponse } from "../types/auth";

const local = Platform.OS === "android" ? "http://10.0.2.2:3333" : "http://localhost:3333";
const homologation = process.env.EXPO_PUBLIC_STAGE === "homologation";
const configured = process.env.EXPO_PUBLIC_API_URL?.trim();
export const API_BASE_URL = (
  homologation
    ? isDedicatedOrigin(configured, approvedOrigin)
      ? configured!
      : ""
    : configured || (__DEV__ ? local : "")
).replace(/\/+$/, "");

const beta = betaHealth(API_BASE_URL);

type ApiOptions = {
  method?: "GET" | "PUT" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  token?: string;
  idempotencyKey?: string;
};

async function send<T>(path: string, options: ApiOptions, access?: string): Promise<T> {
  if (!API_BASE_URL || (!__DEV__ && !API_BASE_URL.startsWith("https://"))) {
    throw new ApiError(0, "CONFIG", "Configure o endereço HTTPS da API para este ambiente.");
  }
  if (
    process.env.EXPO_PUBLIC_STAGE === "preview" &&
    new URL(API_BASE_URL).hostname.toLowerCase().replace(/\.$/, "") === "api-fitsphere.onrender.com"
  )
    throw new ApiError(0, "CONFIG", "Preview exige uma API isolada.");
  if (homologation && options.body instanceof FormData && !acceptsFile(path, options.method))
    throw new ApiError(0, "CONFIG", "Envio de arquivos desativado na homologação.");
  const headers: Record<string, string> = { Accept: "application/json" };
  if (access) headers.Authorization = "Bearer " + access;
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;
  const body = options.body instanceof FormData ? options.body : JSON.stringify(options.body);
  if (typeof body === "string") headers["Content-Type"] = "application/json";
  if (homologation) {
    if ((await NetInfo.fetch().catch(() => null))?.isConnected === false) {
      beta.invalidate();
      throw new ApiError(0, "OFFLINE", "Sem internet. Seus dados locais continuam disponíveis.");
    }
    try { await beta.confirm(); } catch (error) {
      const failure = error as Error & {code: string};
      throw new ApiError(0, failure.code, failure.message);
    }
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), homologation ? 95000 : 60000);
  try {
    const response = await fetch(API_BASE_URL + path, {
      ...(homologation ? { redirect: "error" as const } : {}),
      method: options.method ?? "GET",
      body,
      headers,
      signal: controller.signal,
    });
    if (response.status === 204) return undefined as T;
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      if (response.status >= 500)
        throw new ApiError(response.status, "UNAVAILABLE", "Servidor indisponível. Tente novamente.");
      throw new ApiError(
        response.status,
        payload?.error ?? "HTTP",
        payload?.message ?? "Falha na solicitação.",
      );
    }
    if (!payload) throw new ApiError(502, "INVALID_RESPONSE", "Resposta inválida do servidor.");
    return payload as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    beta.invalidate();
    throw new ApiError(0, "NETWORK", "Falha temporária de conexão. Verifique a rede e tente novamente.");
  } finally {
    clearTimeout(timer);
  }
}

export const sessions = createSessionStore({
  read: readTokens,
  write: writeTokens,
  uuid: randomUUID,
  renew: ({ refreshToken, requestId }) =>
    send<AuthResponse>("/api/v1/auth/refresh", {
      method: "POST",
      body: { refreshToken, requestId },
    }),
  revoke: (refreshToken) => send<void>("/api/v1/auth/logout", { method: "POST", body: { refreshToken } }),
});

export async function apiRequest<T>(path: string, options: ApiOptions = {}): Promise<T> {
  if (!options.token) return send<T>(path, options);
  if (options.method && options.method !== "GET")
    options = { ...options, idempotencyKey: options.idempotencyKey ?? randomUUID() };
  return sessions.request(options.token!, (access) => send<T>(path, options, access));
}
