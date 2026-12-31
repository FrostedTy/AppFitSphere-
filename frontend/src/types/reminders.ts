export type MealReminderId = "breakfast" | "lunch" | "dinner";

export type TimeOfDay = {
  hour: number;
  minute: number;
};

export type MealReminderSetting = TimeOfDay & {
  enabled: boolean;
};

export type WorkoutReminderSetting = TimeOfDay & {
  enabled: boolean;
  /** Dias locais da semana no padrão JS: domingo=0 até sábado=6. */
  weekdays: number[];
};

export type WaterReminderSetting = TimeOfDay & {
  enabled: boolean;
  endHour: number;
  endMinute: number;
  /** Intervalo em horas entre o primeiro e o último aviso. */
  every: number;
};

export type ReminderSettings = {
  meals: Record<MealReminderId, MealReminderSetting>;
  workouts: WorkoutReminderSetting;
  water: WaterReminderSetting;
  checkIn: TimeOfDay & { enabled: boolean };
};

export type ReminderPermissionState = "granted" | "denied" | "unknown" | "unsupported";

export type ReminderPlanItem = {
  key: string;
  kind: "meal" | "workout" | "water" | "checkIn";
  hour: number;
  minute: number;
  weekday?: number;
};
