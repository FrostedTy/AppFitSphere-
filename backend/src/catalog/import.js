import { isDeepStrictEqual } from "node:util";
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";
import { catalog, source, normalize } from "./data.js";

// Only the compiled, licensed inventory can be imported. Never trust an API payload.
export async function importCatalog(db, { dryRun = true } = {}) {
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT 1::int AS locked FROM pg_advisory_xact_lock(733211)`;
      const existing = await tx.exercise.findMany({ where: { official: true } });
      const byKey = new Map(existing.map((row) => [row.sourceKey, row]));
      const names = new Map(existing.map((row) => [normalize(row.name), row.id]));
      const inserts = [],
        updates = [];
      let archived = 0;
      for (const row of catalog) {
        const old = byKey.get(row.sourceKey);
        if (old?.archivedAt) {
          archived++;
          continue;
        }
        if (
          (old && (old.id !== row.id || old.catalogVersion > source.version)) ||
          (names.has(normalize(row.name)) && names.get(normalize(row.name)) !== row.id)
        )
          throw Error("Conflito de identidade ou versão em " + row.sourceKey);
        if (!old) inserts.push(row);
        else if (Object.entries(row).some(([key, v]) => !isDeepStrictEqual(v, old[key]))) updates.push(row);
      }
      if (!dryRun) {
        if (inserts.length) await tx.exercise.createMany({ data: inserts });
        for (const { id, ...data } of updates)
          await tx.exercise.update({ where: { id, official: true, ownerId: null, archivedAt: null }, data });
      }
      return {
        dryRun,
        version: source.version,
        total: catalog.length,
        insert: inserts.length,
        update: updates.length,
        archived,
        unchanged: catalog.length - inserts.length - updates.length - archived,
      };
    },
    { timeout: 30000 },
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = new URL(process.env.DATABASE_URL || "about:blank");
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    url.hostname !== "127.0.0.1" ||
    !/^\/\w+_test$/.test(url.pathname) ||
    url.search ||
    process.env.NODE_ENV !== "test"
  )
    throw Error("Importação local exige NODE_ENV=test e PostgreSQL em 127.0.0.1 com sufixo _test.");
  const db = new PrismaClient({ datasourceUrl: url.href });
  try {
    const args = process.argv.slice(2);
    console.log(await importCatalog(db, { dryRun: args.length !== 1 || args[0] !== "--apply" }));
  } catch {
    console.error("Falha na importação. Confira a migração e os identificadores.");
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}
