export type Screen =
  | "dashboard"
  | "panel"
  | "workouts"
  | "nutrition"
  | "pantry"
  | "shopping"
  | "recipes"
  | "menu"
  | "progress"
  | "profile"
  | "body"
  | "sleep"
  | "checkin"
  | "recovery"
  | "reminders"
  | "learn"
  | "ask";
const recovery: Screen[] = ["sleep", "checkin", "recovery"],
  food: Screen[] = ["nutrition", "pantry", "shopping", "recipes", "menu"];
/** Opened from the day panel, or still among the screens reached from it. */
export const fromPanel = (current: Screen, next: Screen, before: boolean) =>
  current === "panel"
    ? next === "workouts" || next === "nutrition" || recovery.includes(next)
    : before && [recovery, food].some((x) => x.includes(current) && x.includes(next));
/** Where "back" leads, on the screen button and on the Android one. */
export function parentOf(screen: Screen, viaPanel: boolean): Screen {
  if (screen !== "nutrition" && food.includes(screen)) return "nutrition";
  if (viaPanel) return "panel";
  if (screen === "body" || recovery.includes(screen)) return "progress";
  return screen === "reminders" ? "profile" : "dashboard";
}
/** These handle the Android button themselves, to close a detail or to ask before leaving something typed. */
export const ownsBack = (screen: Screen) => screen === "sleep" || screen === "body" || screen === "progress" || screen === "learn" || screen === "ask" || screen === "pantry" || screen === "shopping" || screen === "recipes" || screen === "menu";
export const tabOf = (screen: Screen): Screen =>
  screen === "body" || recovery.includes(screen)
    ? "progress"
    : screen === "reminders"
      ? "profile"
      : food.includes(screen)
        ? "nutrition"
        : screen === "panel" || screen === "learn" || screen === "ask"
          ? "dashboard"
          : screen;
