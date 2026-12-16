import { openDatabaseSync } from "expo-sqlite";
import { sqlite } from "../utils/local";
export const storage = sqlite(openDatabaseSync("fit-training-v1.db"));
