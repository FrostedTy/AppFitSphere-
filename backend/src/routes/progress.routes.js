import { Router } from "express";
import { createBodyWeight, listBodyWeight } from "../controllers/body-weight.controller.js";

import { history, body, changeBody, schedule } from "../controllers/progress.js";
const router = Router();

// O app aplica requireAuth antes deste router; o owner vem exclusivamente do JWT.
router.get("/schedule", schedule);
router.get("/history", history);
router.get("/body", body);
router.put("/body", changeBody);
router.get("/body-weight", listBodyWeight);
router.post("/body-weight", createBodyWeight);

export default router;
