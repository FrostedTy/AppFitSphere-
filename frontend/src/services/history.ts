import { apiRequest } from "./api";
import type { TrainingService } from "./training";
import type { Session } from "../utils/analysis";
import type { Plan } from "../utils/plans";

export async function pages<T>(resource: "body" | "history" | "sleep" | "check-ins", token: string, limit = 25) {
  type Page = { items: T[]; next: null | { before: string; id: string } };
  const items: T[] = [];
  let cursor = "";
  do {
    const page: Page = await apiRequest<Page>("/api/v1/progress/" + resource + "?limit=" + limit + cursor, {
      token,
    });
    items.push(...page.items);
    cursor = page.next ? "&before=" + encodeURIComponent(page.next.before) + "&id=" + page.next.id : "";
  } while (cursor);
  return items;
}

type Header = { at: number; ids: string[]; plan?: Plan | null };
/** The finished workouts kept on this device since the last refresh. */
export function savedHistory(db: TrainingService) {
  const header = db.read<Header>("history6");
  return header
    ? {
        ...header,
        items: header.ids.map((id) => db.read<Session>("closed:" + id)).filter((x): x is Session => !!x),
      }
    : null;
}
export async function refreshHistory(db: TrainingService, token: string) {
  const items = await pages<Session>("history", token);
  const { plan } = await apiRequest<{ plan: Plan | null }>("/api/v1/progress/schedule", { token });
  const known = new Set(db.read<Header>("history6")?.ids);
  for (const item of items) if (!known.has(item.run.id)) db.write("closed:" + item.run.id, item);
  const header = { at: Date.now(), ids: items.map((x) => x.run.id), plan };
  db.write("history6", header);
  return { ...header, items };
}
