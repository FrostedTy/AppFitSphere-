import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { deleteAccount, getCurrentUser, login, register, refresh, logout } from "../controllers/auth.controller.js";
import { exportAccount } from "../controllers/export.js";
import { requireAuth } from "../middleware/require-auth.js";

const router = Router();

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    error: "TOO_MANY_REQUESTS",
    message: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
  },
});

router.post("/register", authRateLimit, register);
router.post("/login", authRateLimit, login);
const sessionLimit = rateLimit({
  windowMs: 60000,
  limit: 60,
  legacyHeaders: false,
  message: { error: "RATE_LIMIT", message: "Aguarde um minuto." },
});
router.post("/refresh", sessionLimit, refresh);
router.post("/logout", sessionLimit, logout);
router.get("/me", requireAuth, getCurrentUser);
// Counted per account, after authentication, so attempts cannot be spread across addresses.
const deletionLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  legacyHeaders: false,
  keyGenerator: (req) => req.auth.userId,
  message: { error: "RATE_LIMIT", message: "Muitas tentativas. Aguarde 15 minutos. Nada foi apagado." },
});
router.post("/delete", requireAuth, deletionLimit, deleteAccount);
router.get(
  "/export",
  requireAuth,
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    legacyHeaders: false,
    keyGenerator: (req) => req.auth.userId,
    message: { error: "RATE_LIMIT", message: "Muitos pedidos. Aguarde 15 minutos para baixar de novo." },
  }),
  exportAccount,
);

export default router;
