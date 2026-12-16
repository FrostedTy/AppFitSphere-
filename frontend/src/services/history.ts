import { apiRequest } from "./api";
export async function pages<T>(resource: "body" | "history", token: string) {
  type Page = { items: T[]; next: null | { before: string; id: string } };
  const items: T[] = [];
  let cursor = "";
  do {
    const page: Page = await apiRequest<Page>("/api/v1/progress/" + resource + "?limit=25" + cursor, {
      token,
    });
    items.push(...page.items);
    cursor = page.next ? "&before=" + encodeURIComponent(page.next.before) + "&id=" + page.next.id : "";
  } while (cursor);
  return items;
}
