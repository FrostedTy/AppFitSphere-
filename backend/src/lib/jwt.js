import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const JWT_ISSUER = "hipertrofia-app-api";
const JWT_ALGORITHM = "HS256";

export function createAccessToken(user, sessionId) {
  return jwt.sign(
    { sid: sessionId },
    env.JWT_SECRET,
    {
      algorithm: JWT_ALGORITHM,
      subject: user.id,
      jwtid: randomUUID(),
      issuer: JWT_ISSUER,
      expiresIn: env.JWT_ACCESS_TOKEN_TTL
    }
  );
}

export function verifyAccessToken(token, options = {}) {
  return jwt.verify(token, env.JWT_SECRET, {
    ...options,
    algorithms: [JWT_ALGORITHM],
    issuer: JWT_ISSUER
  });
}
