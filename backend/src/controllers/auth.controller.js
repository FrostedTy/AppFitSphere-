import { randomBytes, createHash, createHmac } from "node:crypto";
import { z } from "zod";
import prisma from "../lib/prisma.js";
import { asyncHandler, HttpError, parseOrThrow, uuidSchema } from "../lib/http.js";
import { createAccessToken } from "../lib/jwt.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import { env } from "../config/env.js";

const passwordSchema = z
  .string()
  .min(8, "A senha deve ter pelo menos 8 caracteres.")
  .max(72, "A senha não pode ultrapassar 72 caracteres.")
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
    message: "A senha deve ter no máximo 72 bytes em UTF-8.",
  });

const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Informe seu nome.").max(120),
    email: z
      .string()
      .trim()
      .email("E-mail inválido.")
      .max(254)
      .transform((email) => email.toLowerCase()),
    password: passwordSchema,
  })
  .strict();

const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("E-mail inválido.")
      .max(254)
      .transform((email) => email.toLowerCase()),
    password: passwordSchema,
  })
  .strict();

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  calorieGoal: true,
  proteinGoalG: true,
  carbohydrateGoalG: true,
  fatGoalG: true,
  createdAt: true,
};

// Faz comparação bcrypt também quando o e-mail não existe, reduzindo diferença de tempo.
const dummyPasswordHash = await hashPassword(randomBytes(32).toString("hex"));

function tokenLifetimeSeconds(lifetime) {
  const match = /^(\d+)([smhd])$/.exec(lifetime);
  const factors = { s: 1, m: 60, h: 3600, d: 86400 };
  return Number(match[1]) * factors[match[2]];
}

const digest = (value) => createHash("sha256").update(value).digest("hex");
function authResponse(user, sessionId, refreshToken) {
  return {
    user,
    refreshToken,
    accessToken: createAccessToken(user, sessionId),
    tokenType: "Bearer",
    expiresIn: tokenLifetimeSeconds(env.JWT_ACCESS_TOKEN_TTL),
  };
}

// Longer than a phone may plausibly stay offline with unsent work. Removing a receipt too early
// would make a late retry look like a new operation.
const RECEIPT_DAYS = 180;

async function openSession(user) {
  await prisma.mutationReceipt.deleteMany({
    where: { userId: user.id, createdAt: { lt: new Date(Date.now() - RECEIPT_DAYS * 86400000) } },
  });
  const token = randomBytes(48).toString("base64url");
  const session = await prisma.authSession.create({
    data: {
      userId: user.id,
      expiresAt: new Date(Date.now() + env.REFRESH_TTL_DAYS * 86400000),
      tokens: { create: { hash: digest(token) } },
    },
  });
  return authResponse(user, session.id, token);
}

const tokenSchema = z.object({ refreshToken: z.string().regex(/^[\w-]{64}$/) }).strict();

export const refresh = asyncHandler(async (req, res) => {
  const { refreshToken, requestId } = parseOrThrow(tokenSchema.extend({ requestId: uuidSchema }), req.body);
  const hash = digest(refreshToken);
  const requestHash = digest(requestId);
  const result = await prisma.$transaction(async (tx) => {
    const link = await tx.refreshToken.findUnique({ where: { hash } });
    if (!link) return null;
    const id = link.sessionId;
    await tx.$queryRaw`SELECT id FROM auth_sessions WHERE id=${id}::uuid FOR UPDATE`;
    const session = await tx.authSession.findUnique({
      where: { id },
      include: { user: { select: publicUserSelect } },
    });
    if (!session || session.revokedAt || session.expiresAt <= new Date()) return null;
    const previous = await tx.refreshToken.findUnique({ where: { hash } });
    // Identical retries after a lost response must return the same successor.
    const next = createHmac("sha512", env.JWT_SECRET)
      .update("refresh:" + refreshToken + ":" + requestId)
      .digest()
      .subarray(0, 48)
      .toString("base64url");
    if (previous.usedAt) {
      const successor = await tx.refreshToken.findUnique({ where: { hash: digest(next) } });
      if (
        previous.requestHash !== requestHash ||
        !successor ||
        successor.usedAt ||
        Date.now() - previous.usedAt.getTime() > 120000
      ) {
        await tx.authSession.update({ where: { id }, data: { revokedAt: new Date() } });
        return null; // commit the revocation before returning 401
      }
    } else {
      await tx.refreshToken.update({ where: { hash }, data: { usedAt: new Date(), requestHash } });
      await tx.refreshToken.create({ data: { hash: digest(next), sessionId: id } });
    }
    return authResponse(session.user, id, next);
  });
  if (!result)
    return res.status(401).json({ error: "SESSION_REVOKED", message: "Sessão expirada ou revogada." });
  res.json(result);
});

export const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = parseOrThrow(tokenSchema, req.body);
  await prisma.authSession.updateMany({
    where: { tokens: { some: { hash: digest(refreshToken) } }, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  res.sendStatus(204);
});

export const register = asyncHandler(async (req, res) => {
  const input = parseOrThrow(registerSchema, req.body);
  const passwordHash = await hashPassword(input.password);
  let user;
  try {
    user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
      },
      select: publicUserSelect,
    });
  } catch (error) {
    if (error.code === "P2002") throw new HttpError(409, "Já existe uma conta com este e-mail.");
    throw error;
  }
  res.status(201).json(await openSession(user));
});

export const login = asyncHandler(async (req, res) => {
  const input = parseOrThrow(loginSchema, req.body);
  const userWithPassword = await prisma.user.findUnique({
    where: { email: input.email },
    select: { ...publicUserSelect, passwordHash: true },
  });
  const matches = await verifyPassword(input.password, userWithPassword?.passwordHash ?? dummyPasswordHash);

  if (!userWithPassword || !matches) {
    return res.status(401).json({ error: "INVALID_CREDENTIALS", message: "E-mail ou senha inválidos." });
  }

  const { passwordHash: _passwordHash, ...user } = userWithPassword;
  res.json(await openSession(user));
});

const deletionSchema = z.object({ password: z.string().max(200) }).strict();

export const deleteAccount = asyncHandler(async (req, res) => {
  const { password } = parseOrThrow(deletionSchema, req.body);
  const { userId } = req.auth;
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
  if (
    !user ||
    !passwordSchema.safeParse(password).success ||
    !(await verifyPassword(password, user.passwordHash))
  ) {
    // Not 401: a typing mistake must not end the session in the app.
    return res.status(403).json({ error: "INVALID_PASSWORD", message: "Senha incorreta. Nada foi apagado." });
  }
  await prisma.$transaction(
    async (tx) => {
      // Blocks concurrent writes to this account until everything is gone.
      await tx.$queryRaw`SELECT id FROM users WHERE id=${userId}::uuid FOR UPDATE`;
      // Order required by the RESTRICT links; the remaining rows cascade from the user.
      await tx.workout.deleteMany({ where: { userId } });
      await tx.trainingPlan.deleteMany({ where: { userId } });
      await tx.workoutTemplate.deleteMany({ where: { userId } });
      await tx.exercise.deleteMany({ where: { ownerId: userId } });
      await tx.user.deleteMany({ where: { id: userId } });
    },
    { maxWait: 10000, timeout: 60000 },
  );
  res.sendStatus(204);
});

export const getCurrentUser = asyncHandler(async (req, res) => {
  const userId = parseOrThrow(uuidSchema, req.auth.userId, "Identidade do token inválida.");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: publicUserSelect });
  if (!user) throw new HttpError(401, "Conta não encontrada. Faça login novamente.");
  res.json({ user });
});
