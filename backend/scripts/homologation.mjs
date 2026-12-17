import { checkHomologation } from "../src/config/homologation.js";
import { PrismaClient } from "@prisma/client";
import { importCatalog } from "../src/catalog/import.js";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

async function main() {
  checkHomologation(process.env);
  const command = process.argv[2];
  if (process.argv.length !== 3) throw Error();
  if (command === "check") {
    console.log("Configuração conferida localmente. Identidade do projeto exige revisão independente.");
    return;
  }
  const cwd = fileURLToPath(new URL("../", import.meta.url));
  if (["status", "deploy"].includes(command)) {
    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", command], {
      cwd,
      stdio: "pipe",
    });
    console.log("Prisma migrate " + command + " concluído.");
    return;
  }
  if (!["inspect", "apply"].includes(command)) throw Error();
  const db = new PrismaClient({ datasourceUrl: process.env.DIRECT_URL });
  try {
    const result = await importCatalog(db, { dryRun: command !== "apply" });
    console.log(result);
  } finally {
    await db.$disconnect();
  }
}
main().catch(() => {
  console.error(
    "Operação de homologação recusada ou incompleta. Verifique configuração e migrações, sem divulgar URLs.",
  );
  process.exitCode = 1;
});
