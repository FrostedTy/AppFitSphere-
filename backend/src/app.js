import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { HttpError } from "./lib/http.js";
import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { requireAuth } from "./middleware/require-auth.js";
import authRoutes from "./routes/auth.routes.js";
import nutritionRoutes from "./routes/nutrition.routes.js";
import workoutRoutes from "./routes/workouts.routes.js";
import progressRoutes from "./routes/progress.routes.js";
import { changeConsent, listConsents } from "./controllers/consents.js";

const app = express();
const allowedOrigins = env.CORS_ORIGIN.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

app.disable("x-powered-by");
// Render termina TLS atrás de um proxy; em produção, confiar só no hop frontal
// permite IP correto no rate limit sem aceitar toda a cadeia X-Forwarded-For.
app.set("trust proxy", env.NODE_ENV === "production" ? 1 : false);

app.use(helmet());
app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});
app.use(
  "/api",
  rateLimit({
    limit: 300,
    windowMs: 60000,
    legacyHeaders: false,
    message: { error: "RATE_LIMIT", message: "Muitas solicitações." },
  }),
);
app.use(
  cors({
    origin: (origin, callback) => {
      // Apps nativos normalmente não enviam Origin; permitir requisições sem esse header.
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      const error = new HttpError(403, "Origem não autorizada pelo CORS.");
      return callback(error);
    },
  }),
);

app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "hypertrophy-app-backend",
    ...(env.FIT_SPHERE_ENV === "homologation" ? { environment: "homologation" } : {}),
    timestamp: new Date().toISOString(),
  });
});

// Cadastro e login são públicos; /auth/me aplica requireAuth dentro do router.
app.use("/api/v1/auth", authRoutes);

// Toda API funcional exige Bearer JWT: nutrição, catálogo, treinos e progressão.
app.use("/api/v1", requireAuth);
app.route("/api/v1/consents").get(listConsents).put(changeConsent);
app.use("/api/v1/nutrition", nutritionRoutes);
app.use("/api/v1", workoutRoutes);
app.use("/api/v1/progress", progressRoutes);

app.use((_req, res) => {
  res.status(404).json({
    error: "NOT_FOUND",
    message: "Rota não encontrada.",
  });
});

// Erros de validação, autenticação, upload e constraints do Prisma são traduzidos para HTTP.
app.use((error, _req, res, _next) => {
  const prismaStatuses = {
    P2000: 400,
    P2002: 409,
    P2003: 409,
    P2025: 404,
    P2034: 409,
    P2028: 409,
    P2024: 503,
    P1001: 503,
  };
  const statusCode =
    error.code === "LIMIT_FILE_SIZE"
      ? 413
      : error.name === "MulterError"
        ? 400
        : Number.isInteger(error.statusCode)
          ? error.statusCode
          : (prismaStatuses[error.code] ?? 500);

  const response = {
    error: statusCode >= 500 ? "SERVER_ERROR" : (error.publicCode ?? "REQUEST_ERROR"),
    message:
      error instanceof HttpError && statusCode < 500
        ? error.message
        : ({
            400: "Entrada inválida.",
            404: "Recurso não encontrado.",
            409: "Conflito de dados. Atualize e tente novamente.",
            413: "Corpo muito grande.",
            503: "Serviço indisponível.",
          }[statusCode] ?? "Erro interno do servidor."),
  };

  if (error instanceof HttpError && Array.isArray(error.cause) && statusCode < 500) {
    response.details = error.cause;
  }

  return res.status(statusCode).json(response);
});

export default app;
