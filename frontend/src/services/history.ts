import { apiRequest } from "./api";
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
