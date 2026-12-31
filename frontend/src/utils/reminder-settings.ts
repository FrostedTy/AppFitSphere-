import type { MealReminderId, ReminderPlanItem, ReminderSettings } from "../types/reminders";

export const defaultReminderSettings: ReminderSettings = {
  meals: {
    breakfast: { enabled: false, hour: 8, minute: 0 },
    lunch: { enabled: false, hour: 12, minute: 30 },
    dinner: { enabled: false, hour: 19, minute: 0 }
  },
  workouts: { enabled: false, weekdays: [1, 3, 5], hour: 18, minute: 0 },
  water: { enabled: false, hour: 8, minute: 0, endHour: 20, endMinute: 0, every: 2 },
  checkIn: { enabled: false, hour: 20, minute: 0 }
};

export function cloneDefaultReminderSettings(): ReminderSettings {
  return {
    meals: {
      breakfast: { ...defaultReminderSettings.meals.breakfast },
      lunch: { ...defaultReminderSettings.meals.lunch },
      dinner: { ...defaultReminderSettings.meals.dinner }
    },
    workouts: { ...defaultReminderSettings.workouts, weekdays: [...defaultReminderSettings.workouts.weekdays] },
    water: { ...defaultReminderSettings.water },
    checkIn: { ...defaultReminderSettings.checkIn }
  };
}

/** Preferências salvas antes de existir um lembrete continuam valendo, com ele desligado. */
export function readStoredReminders(value: unknown): ReminderSettings {
  const settings = value && typeof value === "object" ? { water: { ...defaultReminderSettings.water }, checkIn: { ...defaultReminderSettings.checkIn }, ...value } : value;
  return validateReminderSettings(settings) ? settings : cloneDefaultReminderSettings();
}

export function buildReminderPlan(settings: ReminderSettings): ReminderPlanItem[] {
  const plan: ReminderPlanItem[] = [];
  for (const id of ["breakfast", "lunch", "dinner"] as const) {
    const meal = settings.meals[id];
    if (meal.enabled) plan.push({ key: `meal-${id}`, kind: "meal", hour: meal.hour, minute: meal.minute });
  }
  if (settings.workouts.enabled) {
    for (const weekday of [...settings.workouts.weekdays].sort((a, b) => a - b)) {
      plan.push({ key: `workout-${weekday}`, kind: "workout", hour: settings.workouts.hour, minute: settings.workouts.minute, weekday });
    }
  }
  if (settings.water.enabled) {
    const { hour, minute, endHour, endMinute, every } = settings.water;
    for (let at = hour * 60 + minute; at <= endHour * 60 + endMinute; at += every * 60)
      plan.push({ key: `water-${at}`, kind: "water", hour: Math.floor(at / 60), minute: at % 60 });
  }
  if (settings.checkIn.enabled) plan.push({ key: "check-in", kind: "checkIn", hour: settings.checkIn.hour, minute: settings.checkIn.minute });
  return plan;
}

export function validateReminderSettings(value: unknown): value is ReminderSettings {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<ReminderSettings>;
  const meals = candidate.meals;
  const workouts = candidate.workouts;
  const validTime = (setting: unknown) => {
    if (!setting || typeof setting !== "object") return false;
    const item = setting as { enabled?: unknown; hour?: unknown; minute?: unknown };
    return typeof item.enabled === "boolean" && Number.isInteger(item.hour) && Number(item.hour) >= 0 && Number(item.hour) <= 23 && Number.isInteger(item.minute) && Number(item.minute) >= 0 && Number(item.minute) <= 59;
  };
  if (!meals || !validTime(meals.breakfast) || !validTime(meals.lunch) || !validTime(meals.dinner) || !workouts || !validTime(workouts)) return false;
  if (!validTime(candidate.checkIn)) return false;
  const water = candidate.water;
  if (!water || !validTime(water) || !validTime({ enabled: true, hour: water.endHour, minute: water.endMinute })) return false;
  if (![1, 2, 3, 4].includes(water.every) || water.endHour * 60 + water.endMinute < water.hour * 60 + water.minute) return false;
  return Array.isArray(workouts.weekdays) && workouts.weekdays.every((day) => Number.isInteger(day) && day >= 0 && day <= 6) && new Set(workouts.weekdays).size === workouts.weekdays.length;
}

export const waterNotificationContent = { title: "Lembrete de água", body: "Se você bebeu água, registre no Fit Sphere." };

/** Aparece na tela bloqueada, então não cita as perguntas nem as respostas. */
export const checkInNotificationContent = { title: "Check-in do dia", body: "Se quiser, faça seu registro de hoje no Fit Sphere." };

export const mealNotificationContent: Record<MealReminderId, { title: string; body: string }> = {
  breakfast: { title: "Hora de cuidar da alimentação", body: "Registre seu café da manhã no Fit Sphere." },
  lunch: { title: "Lembrete de refeição", body: "Registre seu almoço e acompanhe seus macros." },
  dinner: { title: "Feche o dia com equilíbrio", body: "Registre seu jantar no Fit Sphere." }
};
