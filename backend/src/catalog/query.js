import { Prisma } from "@prisma/client";
import { z } from "zod";
import { normalize, options, regions, source } from "./data.js";
import { parseOrThrow } from "../lib/http.js";

const { sql, join, empty } = Prisma;
const schema = z
  .object({
    search: z.string().trim().max(120).optional(),
    muscleGroup: z.string().trim().min(1).max(80).optional(),
    ...Object.fromEntries(
      Object.entries(options)
        .filter(([k]) => k !== "muscleGroup")
        .map(([key, values]) => [key, z.enum(values).optional()]),
    ),
    favorites: z.enum(["true", "false"]).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(24),
    offset: z.coerce.number().int().min(0).max(100000).default(0),
  })
  .strict();

export const withFavorite = (userId) => ({ favorites: { where: { userId }, select: { exerciseId: true } } });
export function present({ favorites, searchTerms, ...item }) {
  return { ...item, favorite: !!favorites?.length, source: item.sourceKey ? source : null };
}

// Only normalized alphanumeric words become patterns. Bound the fallback to a single edit.
function fuzzy(q) {
  if (!/^[a-z0-9]{5,18}$/.test(q)) return empty;
  const variants = [...q].flatMap((_, i) => {
    const l = q.slice(0, i),
      r = q.slice(i + 1);
    return [l + r, l + "." + r, l + "." + q.slice(i), ...(r ? [l + r[0] + q[i] + r.slice(1)] : [])];
  });
  return sql`WHEN EXISTS (SELECT FROM unnest(terms) word WHERE word ~ ${"^(" + variants.join("|") + ")$"}) THEN 5
    WHEN EXISTS (SELECT FROM unnest(terms) word WHERE word ~ ${"(^| )(" + variants.join("|") + ")( |$)"}) THEN 6`;
}
export async function searchCatalog(db, userId, params) {
  const p = parseOrThrow(schema, params);
  const q = normalize(p.search ?? "");
  const filters = [sql`e.archived_at IS NULL`, sql`(e.official OR e.owner_id=${userId}::uuid)`];
  if (p.scope) filters.push(sql`e.official=${p.scope === "Oficiais"}`);
  if (p.favorites === "true") filters.push(sql`f.user_id IS NOT NULL`);
  if (p.muscleGroup) {
    const key = Object.keys(regions).find((k) => normalize(k) === normalize(p.muscleGroup));
    const names = [...new Set([p.muscleGroup, ...(regions[key] ?? [])])].map((s) => s.toLowerCase());
    filters.push(sql`lower(e.muscle_group) IN (${join(names)})`);
  }
  if (p.equipment) filters.push(sql`e.equipment @> ARRAY[${p.equipment}]::text[]`);
  if (p.secondary) filters.push(sql`e.secondary @> ARRAY[${p.secondary}]::text[]`);
  for (const [key, column] of Object.entries({
    category: sql`e.category`,
    difficulty: sql`e.difficulty`,
    kind: sql`e.kind`,
    movement: sql`e.movement`,
  }))
    if (p[key]) filters.push(sql`${column}=${p[key]}`);
  if (p.pattern)
    filters.push(sql`(e.pattern=${p.pattern} OR e.biomechanics->>'secondaryPattern'=${p.pattern})`);
  const ranking = !q
    ? sql`0`
    : sql`CASE WHEN terms[1]=${q} THEN 0
    WHEN ${q}=ANY(terms) THEN 1
    WHEN terms[1] LIKE ${q + "%"} THEN 2
    WHEN EXISTS(SELECT FROM unnest(terms) word WHERE word LIKE ${q + "%"}) THEN 3
    WHEN EXISTS(SELECT FROM unnest(terms) word WHERE strpos(word,${q})>0) THEN 4
    ${fuzzy(q)} ELSE 7 END`;
  // Page IDs before hydrating wide records. Preserve rank even with duplicate display names.
  return db.$transaction(
    async (tx) => {
      const [page] = await tx.$queryRaw`
      WITH scoped AS (
        SELECT e.id, CASE WHEN cardinality(e.search_terms)>0 THEN e.search_terms ELSE ARRAY[lower(e.name)] END AS terms
        FROM exercises e LEFT JOIN exercise_favorites f ON f.exercise_id=e.id AND f.user_id=${userId}::uuid
        WHERE ${join(filters, " AND ")}
      ), matches AS (
        SELECT id,terms[1] AS label,${ranking} AS rank FROM scoped
      ), hits AS (SELECT * FROM matches WHERE rank<7)
      SELECT (SELECT count(*)::int FROM hits) AS total,
        ARRAY(SELECT id FROM hits ORDER BY rank,label,id LIMIT ${p.limit} OFFSET ${p.offset}) AS ids`;
      const items = await tx.exercise.findMany({
        where: { id: { in: page.ids }, archivedAt: null, OR: [{ official: true }, { ownerId: userId }] },
        include: withFavorite(userId),
      });
      const byId = new Map(items.map((x) => [x.id, present(x)]));
      return {
        items: page.ids.map((id) => byId.get(id)),
        page: { limit: p.limit, offset: p.offset, total: page.total },
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
