import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import type { Tokens } from "./session";

const KEY = "fitsphere.session.v2";
export async function readTokens(): Promise<Tokens | null> {
  if (Platform.OS === "web") return null;
  await SecureStore.deleteItemAsync("hipertrofia.access-token");
  const raw = await SecureStore.getItemAsync(KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function writeTokens(tokens: Tokens | null) {
  if (Platform.OS === "web") return;
  if (!tokens) await SecureStore.deleteItemAsync(KEY);
  else
    await SecureStore.setItemAsync(KEY, JSON.stringify(tokens), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
}
