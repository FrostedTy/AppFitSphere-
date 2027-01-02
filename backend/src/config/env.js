import "dotenv/config";
import { checkHomologation } from "./homologation.js";
import { z } from "zod";

const envSchema = z
  .object({
    FIT_SPHERE_ENV: z.enum(["development", "test", "production", "homologation"]).optional(),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(3333),
    DATABASE_URL: z.string().min(1, "DATABASE_URL é obrigatória"),
    GEMINI_API_KEY: z.string().optional(),
    REFRESH_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    GEMINI_MODEL: z.string().min(1).default("gemini-3.8-flash"),
    NUTRITION_AI_MODE: z.enum(["gemini", "mock"]).default("gemini"),
    JWT_SECRET: z
      .string()
      .min(32, "JWT_SECRET deve ter ao menos 32 caracteres aleatórios")
      .refine((secret) => !/substitua|change.?me|replace.?me|example/i.test(secret), {
        message: "JWT_SECRET ainda contém texto de exemplo; gere um segredo aleatório.",
      }),
    JWT_ACCESS_TOKEN_TTL: z
      .string()
      .regex(/^\d+[smhd]$/, "Use um TTL como 15m, 1h ou 1d")
      .default("15m")
      .refine((value) => {
        const seconds = parseInt(value) * { s: 1, m: 60, h: 3600, d: 86400 }[value.at(-1)];
        return seconds > 0 && seconds <= 1800;
      }),
    CORS_ORIGIN: z.string().default(""),
    // Requests to the AI in one day. The total is what limits the cost if many accounts are created.
    NUTRITION_AI_DAILY_PER_USER: z.coerce.number().int().min(1).max(100).default(10),
    NUTRITION_AI_DAILY_TOTAL: z.coerce.number().int().min(1).max(100000).default(90),
    // Public address sent to Open Food Facts, which asks every app for one. Empty turns the lookup off.
    FOOD_DATA_CONTACT: z.union([z.literal(""), z.string().email()]).default(""),
    // Turn on once app versions that cannot ask for consent are retired.
    CONSENT_REQUIRED: z
      .enum(["true", "false"])
      .default("false")
      .transform((x) => x === "true"),
    // Suggested plans. Keep off in production until a fitness professional reviews the rules.
    PLAN_SUGGESTIONS: z
      .enum(["true", "false"])
      .default("false")
      .transform((x) => x === "true"),
    // Next load of each exercise. Same condition: off in production until the rules are reviewed.
    LOAD_SUGGESTIONS: z
      .enum(["true", "false"])
      .default("false")
      .transform((x) => x === "true"),
    // Calorie goal by the weight trend. Off in production until a dietitian reviews the rules.
    // It also needs limits.lowGoal in nutrition/adjust.js.
    CALORIE_SUGGESTIONS: z
      .enum(["true", "false"])
      .default("false")
      .transform((x) => x === "true"),
    MAX_IMAGE_SIZE_BYTES: z.coerce
      .number()
      .int()
      .positive()
      .default(10 * 1024 * 1024),
  })
  .superRefine((config, context) => {
    if (config.CORS_ORIGIN.split(",").some((v) => v.trim() === "*"))
      context.addIssue({ code: "custom", path: ["CORS_ORIGIN"], message: "Use origens explícitas." });
    if (config.NUTRITION_AI_MODE === "mock" && config.NODE_ENV !== "test") {
      context.addIssue({
        code: "custom",
        path: ["NUTRITION_AI_MODE"],
        message: "O modo mock da nutrição só pode ser usado quando NODE_ENV=test.",
      });
    }
    if (config.NUTRITION_AI_MODE === "mock") {
      let databaseName = "";
      try {
        databaseName = new URL(config.DATABASE_URL).pathname.split("/").filter(Boolean).at(-1) || "";
      } catch {
        // DATABASE_URL inválida permanece sujeita às demais validações do setup Prisma.
      }
      if (!/(?:^|[_-])(test|e2e)(?:$|[_-])/i.test(databaseName)) {
        context.addIssue({
          code: "custom",
          path: ["DATABASE_URL"],
          message: "O modo mock exige que o nome do banco contenha 'test' ou 'e2e'.",
        });
      }
    }
  });

if (process.env.FIT_SPHERE_ENV === "homologation") checkHomologation(process.env);
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Variáveis de ambiente inválidas:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
