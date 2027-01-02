import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { HttpError } from "../lib/http.js";
import multer from "multer";
import { env } from "../config/env.js";
import { changeAdjustment, readAdjustment } from "../controllers/adjustment.js";
import { readBarcode } from "../controllers/barcode.js";
import { changeDiary, readDiary } from "../controllers/diary.js";
import { consentFor } from "../controllers/consents.js";
import { changeMenu, readMenu } from "../controllers/menu.js";
import { changePantry, readPantry } from "../controllers/pantry.js";
import { changeRecipe, readRecipes } from "../controllers/recipes.js";
import { analyzeMeal, deleteMeal, estimateMeal, getDailyMealHistory } from "../controllers/nutrition.controller.js";

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.MAX_IMAGE_SIZE_BYTES,
    fields: 1,
    parts: 3,
    fieldSize: 20000,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    const acceptedMimeTypes = new Set([
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "image/heic",
      "image/heif",
    ]);

    if (!acceptedMimeTypes.has(file.mimetype)) {
      return callback(
        new HttpError(415, "Formato de imagem não suportado. Use JPEG, PNG, WebP, HEIC ou HEIF."),
      );
    }

    return callback(null, true);
  },
});

// /history, /meals and /analyze are kept for installed versions. The current app uses /diary and /estimate.
router.get("/history", getDailyMealHistory);
router.delete("/meals/:id", deleteMeal);
router.route("/diary").get(readDiary).put(changeDiary);
router.route("/pantry").get(readPantry).put(changePantry);
router.route("/recipes").get(readRecipes).put(changeRecipe);
router.route("/menu").get(readMenu).put(changeMenu);
router.route("/adjustment").get(readAdjustment).put(changeAdjustment);
router.get(
  "/barcode/:code",
  rateLimit({
    windowMs: 60000,
    limit: 10,
    keyGenerator: (req) => req.auth.userId,
    message: { error: "RATE_LIMIT", message: "Muitas consultas. Tente de novo em um minuto." },
  }),
  readBarcode,
);
// One limiter for both routes, so using the two does not double the allowance.
export const pace = rateLimit({
  windowMs: 60000,
  limit: 8,
  keyGenerator: (req) => req.auth.userId,
  message: { error: "RATE_LIMIT", message: "Muitas estimativas seguidas. Tente de novo em um minuto." },
});
const readPhoto = [
  upload.single("image"),
  (req, res, next) => {
    if (!req.file) return next();
    const { buffer, mimetype } = req.file;
    const signature = buffer.subarray(0, 8).toString("hex");
    const valid = {
      "image/jpeg": signature.startsWith("ffd8ff"),
      "image/jpg": signature.startsWith("ffd8ff"),
      "image/png": signature === "89504e470d0a1a0a",
      "image/webp": buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP",
      "image/heic": buffer.toString("ascii", 4, 8) === "ftyp",
      "image/heif": buffer.toString("ascii", 4, 8) === "ftyp",
    };
    next(valid[mimetype] ? undefined : new HttpError(415, "Imagem incompatível."));
  },
];
// The current app always asks first, so here a missing authorization is never accepted.
router.post("/estimate", pace, consentFor("meal_ai", true), readPhoto, estimateMeal);
router.post("/analyze", pace, consentFor("meal_ai"), readPhoto, analyzeMeal);

export default router;
