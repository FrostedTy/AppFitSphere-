export const intents = { maintain: "Manter o peso", gain: "Ganhar devagar", lose: "Perder devagar" };
export type Intent = keyof typeof intents;
export type Adjusted = {
  id: string;
  intent: Intent;
  before: number;
  suggested: number;
  after: number;
  createdAt: string;
  undoneAt: string | null;
};
/** The rules live in the server, which also writes the explanation. The app only shows it. */
export type Review = { kind: string; alert: boolean; goal: number | null; suggested: number | null; lines: string[] };
export type Answer = {
  status: "unavailable" | "consent" | "body" | "ready";
  consented: boolean;
  history: Adjusted[];
  undo: string | null;
  review: Review | null;
};
export const isAnswer = (x: Answer) =>
  ["unavailable", "consent", "body", "ready"].includes(x?.status) &&
  Array.isArray(x.history) &&
  (x.review === null || Array.isArray(x.review?.lines));

/** What stays in this device: the intention and the day a refused suggestion may come back. */
export type Choice = { intent?: Intent; until?: string };
export const PAUSE_DAYS = 14;
const MAX_STEP = 150;

/** Typed goal, kept within one small step above the current one. */
export function editedGoal(text: string, before: number) {
  const n = Number(text.trim());
  if (!/^\d+$/.test(text.trim()) || n <= before || n > before + MAX_STEP)
    throw Error(
      "Use um valor inteiro entre " + (before + 1) + " e " + (before + MAX_STEP) + " kcal. Para outro valor, use Minhas metas.",
    );
  return n;
}
