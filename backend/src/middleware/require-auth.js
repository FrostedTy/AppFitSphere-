import { verifyAccessToken } from "../lib/jwt.js";

import prisma from "../lib/prisma.js";
import { uuidSchema } from "../lib/http.js";

export async function requireAuth(req, res, next) {
  const authorization = req.get("authorization");
  const [scheme, token, extra] = authorization?.trim().split(/\s+/) ?? [];

  if (scheme?.toLowerCase() !== "bearer" || !token || extra) {
    return res.status(401).json({
      error: "UNAUTHORIZED",
      message: "Envie um token válido no cabeçalho Authorization: Bearer <token>.",
    });
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (error) {
    const expired = error.name === "TokenExpiredError";
    return res
      .status(401)
      .json({
        error: expired ? "TOKEN_EXPIRED" : "UNAUTHORIZED",
        message: expired ? "Token expirado." : "Token inválido.",
      });
  }
  if (
    !uuidSchema.safeParse(payload.sub).success ||
    !uuidSchema.safeParse(payload.sid).success ||
    !(await prisma.authSession.findFirst({
      where: { id: payload.sid, userId: payload.sub, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true },
    }))
  ) {
    return res.status(401).json({ error: "SESSION_REVOKED", message: "Sessão encerrada." });
  }
  req.auth = { userId: payload.sub, sessionId: payload.sid };
  next();
}
