export type Draft = { name: string; muscleGroup: string; equipment: string[]; instructions: string };
export function applyFavorite<T extends { id: string; favorite: boolean }>(
  rows: T[],
  id: string,
  favorite: boolean,
) {
  return rows.map((row) => (row.id === id ? { ...row, favorite } : row));
}
export type Filters = Record<string, string>;
export function queryFor(search: string, filters: Filters, offset = 0) {
  const params = new URLSearchParams({ limit: "20", offset: String(offset) });
  if (search.trim()) params.set("search", search.trim());
  for (const key of Object.keys(filters).sort()) if (filters[key]) params.set(key, filters[key]);
  return params.toString();
}
export function toggle(list: string[], id: string) {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}
export function draftFor(item?: {
  name: string;
  muscleGroup: string | null;
  instructions: string | null;
  equipment: string[];
}): Draft {
  return {
    name: item?.name ?? "",
    muscleGroup: item?.muscleGroup ?? "",
    instructions: item?.instructions ?? "",
    equipment: item?.equipment ?? [],
  };
}
export function validDraft(input: Draft) {
  return !!(
    input.name.trim() &&
    input.muscleGroup.trim() &&
    input.equipment.length &&
    input.equipment.length <= 12
  );
}
export const listState = (loading: boolean, error: string, count: number) =>
  error ? "error" : loading ? "loading" : count ? "ready" : "empty";

// One instance per account-bound picker. In-flight work is discarded on invalidation.
export function createPageLoader<T>(fetchPage: (q: string) => Promise<T>) {
  const cache = new Map<string, { until: number; data: Promise<T> }>();
  let version = 0;
  return {
    invalidate() {
      version++;
      cache.clear();
    },
    cancel() {
      version++;
    },
    async read(q: string) {
      const request = ++version;
      let entry = cache.get(q);
      if (!entry || entry.until < Date.now()) {
        if (cache.size >= 12) cache.delete(cache.keys().next().value!);
        entry = { until: Date.now() + 30000, data: fetchPage(q) };
        cache.set(q, entry);
      }
      try {
        const value = await entry.data;
        return request === version ? value : undefined;
      } catch (error) {
        if (cache.get(q) === entry) cache.delete(q);
        if (request === version) throw error;
      }
    },
  };
}
