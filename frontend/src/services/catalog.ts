import { apiRequest } from "./api";
import type { Workout, ExerciseCatalogItem } from "../types/workouts";
import type { Draft } from "../utils/catalog";

const root = "/api/v1/exercises";
export type Exercise = ExerciseCatalogItem & {
  official: boolean;
  favorite: boolean;
  equipment: string[];
  secondary: string[];
  optionalEquipment: string[];
  biomechanics?: { secondaryPattern?: string };
  english?: string;
  aliases: string[];
  difficulty?: string;
  pattern?: string;
  cue?: string;
  movement?: string;
  category?: string;
  kind?: string;
  laterality?: string;
  resistance?: string;
  tracking?: string;
  related?: { id: string; name: string }[];
  source?: { name: string; license: string };
};
export type Page = { items: Exercise[]; page: { total: number; offset: number; limit: number } };
export const loadCatalog = (token: string, query: string) => apiRequest<Page>(root + "?" + query, { token });
export const loadFilters = (token: string) =>
  apiRequest<Record<string, string[]>>(root + "/filters", { token });
export const loadDetail = (token: string, id: string) => apiRequest<Exercise>(root + "/" + id, { token });
export const setFavorite = (token: string, id: string, active: boolean) =>
  apiRequest<{ favorite: boolean }>(root + "/" + id + "/favorite", {
    token,
    method: active ? "PUT" : "DELETE",
  });
export const savePrivate = (token: string, body: Draft, id?: string) =>
  apiRequest<Exercise>(id ? root + "/" + id : root, { token, method: id ? "PATCH" : "POST", body });
export const archivePrivate = (token: string, id: string) =>
  apiRequest<void>(root + "/" + id, { method: "DELETE", token });
export const addCatalogItems = (
  token: string,
  workout: string,
  exerciseIds: string[],
  expectedCount: number,
) =>
  apiRequest<Workout>("/api/v1/workouts/" + workout + "/exercises/batch", {
    token,
    method: "POST",
    body: { exerciseIds, expectedCount },
  });
