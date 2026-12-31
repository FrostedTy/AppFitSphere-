import { Router } from "express";
import { createBodyWeight, listBodyWeight } from "../controllers/body-weight.controller.js";

import { history, body, changeBody, schedule } from "../controllers/progress.js";
import { changeSleep, sleep } from "../controllers/sleep.js";
import { changeCheckIn, checkIns } from "../controllers/check-in.js";
const router = Router();

// O app aplica requireAuth antes deste router; o owner vem exclusivamente do JWT.
router.get("/schedule", schedule);
router.get("/history", history);
router.get("/body", body);
router.put("/body", changeBody);
router.route("/sleep").get(sleep).put(changeSleep);
router.route("/check-ins").get(checkIns).put(changeCheckIn);
router.get("/body-weight", listBodyWeight);
router.post("/body-weight", createBodyWeight);

export default router;
