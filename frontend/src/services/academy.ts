import { lessons } from "../data/lessons";
import { shown } from "../utils/academy";

/** Lessons without a professional review appear only in development and in the closed Beta, marked as drafts. */
export const availableLessons = shown(lessons, __DEV__ || process.env.EXPO_PUBLIC_STAGE === "homologation");
