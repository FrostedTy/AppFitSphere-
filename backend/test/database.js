import EmbeddedPostgres from "embedded-postgres";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { once } from "node:events";
import { execFileSync } from "node:child_process";

export async function startDatabase() {
  if (process.env.DATABASE_URL || process.env.DIRECT_URL)
    throw Error("Remove database variables before starting isolated tests.");
  // Ignore connection defaults inherited from local PostgreSQL tooling.
  for (const key of Object.keys(process.env)) {
    if (/^PG(HOST|PORT|DATABASE|USER|PASSWORD|SERVICE|OPTIONS|SSLMODE)/.test(key)) delete process.env[key];
  }
  const ip = "127.0.0.1";
  const probe = createServer().listen(0, ip);
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  const password = randomBytes(32).toString("hex");
  const pg = new EmbeddedPostgres({
    databaseDir: mkdtempSync(join(tmpdir(), "fitsphere-test-")),
    user: "postgres",
    port,
    password,
    persistent: false,
    authMethod: "scram-sha-256",
    postgresFlags: ["-h", ip],
    onLog() {},
    onError() {},
  });
  await pg.initialise();
  await pg.start();
  const client = pg.getPgClient("postgres", ip);
  try {
    await client.connect();
    const base = "postgresql://postgres:" + password + "@" + ip + ":" + port + "/";
    // All addresses are constructed here, never loaded from .env or CI secrets.
    await client.query("CREATE DATABASE empty_test");
    const url = base + "empty_test";
    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
      env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url },
      stdio: "ignore",
    });
    execFileSync(
      process.execPath,
      [
        "node_modules/prisma/build/index.js",
        "migrate",
        "diff",
        "--from-schema-datasource",
        "prisma/schema.prisma",
        "--to-schema-datamodel",
        "prisma/schema.prisma",
        "--exit-code",
      ],
      { env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url }, stdio: "ignore" },
    );
    const db = base + "postgres";
    if (new URL(db).hostname !== ip) throw Error("Unexpected database host.");
    Object.assign(process.env, {
      DATABASE_URL: db,
      DIRECT_URL: db,
      NODE_ENV: "test",
      JWT_SECRET: randomBytes(48).toString("hex"),
      JWT_ACCESS_TOKEN_TTL: "15m",
      GEMINI_API_KEY: "",
      NUTRITION_AI_MODE: "gemini",
    });
    const files = readdirSync("prisma/migrations")
      .filter((x) => /^\d/.test(x))
      .sort();
    const apply = (name) =>
      client.query(readFileSync("prisma/migrations/" + name + "/migration.sql", "utf8"));
    for (const name of files.slice(0, 2)) await apply(name);
    const ids = Array.from({ length: 5 }, () => randomUUID());
    await client.query(
      "INSERT INTO users(id,name,email,password_hash,updated_at) VALUES($1,'Legacy','old@example.org','unused',now())",
      [ids[0]],
    );
    await client.query(
      "INSERT INTO workouts(id,user_id,name,started_at,finished_at,updated_at) VALUES($1,$2,'Old',now(),now(),now())",
      [ids[1], ids[0]],
    );
    await client.query("INSERT INTO exercises(id,name,updated_at) VALUES($1,'Legacy curl',now())", [ids[2]]);
    await client.query("INSERT INTO workout_exercises(id,workout_id,exercise_id) VALUES($1,$2,$3)", [
      ids[3],
      ids[1],
      ids[2],
    ]);
    await client.query(
      "INSERT INTO workout_sets(id,workout_exercise_id,set_number,weight_kg,repetitions,completed) VALUES($1,$2,1,55,8,true)",
      [ids[4], ids[3]],
    );
    for (const name of files.slice(2)) {
      if (name === "20261215040000_catalog") {
        ids.push(randomUUID(), randomUUID());
        await client.query(
          "INSERT INTO exercises(id,owner_id,name,updated_at) VALUES($1,$2,'Tríceps antigo',now())",
          [ids[5], ids[0]],
        );
        await client.query(
          "INSERT INTO workout_templates(id,user_id,name,updated_at) VALUES($1,$2,'Ficha anterior',now())",
          [ids[6], ids[0]],
        );
        await client.query(
          'INSERT INTO template_exercises(id,template_id,exercise_id,"order") VALUES($1,$2,$3,0)',
          [randomUUID(), ids[6], ids[5]],
        );
      }
      if (name === "20261215050000_plans") {
        await client.query("INSERT INTO exercise_favorites(user_id,exercise_id) VALUES ($1,$2)", [
          ids[0],
          ids[5],
        ]);
        await client.query(
          "INSERT INTO set_prescriptions(id,item_id,set_number,repetitions,weight_kg) SELECT $1,id,1,8,32.5 FROM template_exercises WHERE template_id=$2",
          [randomUUID(), ids[6]],
        );
      }
      if (name === "20261230150000_diary") {
        ids.push(randomUUID());
        await client.query(
          "INSERT INTO meals(id,user_id,source,description,calories,protein_grams,carbohydrates_grams,fat_grams,updated_at) VALUES($1,$2,'IMAGE',NULL,520.5,45,65,0,now())",
          [ids[7], ids[0]],
        );
      }
      if (name === "20270101180000_day_changes") {
        ids.push(randomUUID());
        await client.query(
          "INSERT INTO training_plans(id,user_id,name,available,updated_at) VALUES($1,$2,'Ficha de antes',ARRAY[1],'2026-11-02T10:00:00')",
          [ids[8], ids[0]],
        );
      }
      await apply(name);
    }
    return {
      client,
      ids,
      close: async () => {
        await client.end();
        await pg.stop();
      },
    };
  } catch (error) {
    await client.end();
    await pg.stop();
    throw error;
  }
}
