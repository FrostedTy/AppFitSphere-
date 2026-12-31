export type Screen =
  | "dashboard"
  | "panel"
  | "workouts"
  | "nutrition"
  | "progress"
  | "profile"
  | "body"
  | "sleep"
  | "checkin"
  | "recovery"
  | "reminders";
const recovery: Screen[] = ["sleep", "checkin", "recovery"];
/** Opened from the day panel, or still among the recovery tabs reached from it. */
export const fromPanel = (current: Screen, next: Screen, before: boolean) =>
  current === "panel"
    ? next === "workouts" || next === "nutrition" || recovery.includes(next)
    : before && recovery.includes(current) && recovery.includes(next);
/** Where "back" leads, on the screen button and on the Android one. */
export function parentOf(screen: Screen, viaPanel: boolean): Screen {
  if (viaPanel) return "panel";
  if (screen === "body" || recovery.includes(screen)) return "progress";
  return screen === "reminders" ? "profile" : "dashboard";
}
export const tabOf = (screen: Screen): Screen =>
  screen === "body" || recovery.includes(screen)
    ? "progress"
    : screen === "reminders"
      ? "profile"
      : screen === "panel"
        ? "dashboard"
        : screen;
