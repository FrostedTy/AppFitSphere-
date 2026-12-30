import { apiRequest } from "./api";
import type { ExerciseProgression, Workout, WorkoutSet } from "../types/workouts";

type Page<T> = { items: T[]; page: { limit: number; offset: number; total: number } };

export function getWorkouts(token: string) {
  return apiRequest<Page<Workout>>("/api/v1/workouts?limit=100&offset=0", { token });
}

export function getOpenWorkouts(token: string) {
  return apiRequest<Page<Workout>>("/api/v1/workouts?status=in_progress&limit=100&offset=0", { token });
}

export function getWorkout(token: string, workoutId: string) {
  return apiRequest<Workout>(`/api/v1/workouts/${encodeURIComponent(workoutId)}`, { token });
}

export function createWorkout(token: string, input: { name: string; split?: string; notes?: string }) {
  return apiRequest<Workout>("/api/v1/workouts", {
    method: "POST", token,
    body: { name: input.name, ...(input.split ? { split: input.split } : {}), ...(input.notes ? { notes: input.notes } : {}) }
  });
}

export function startWorkout(token: string, workoutId: string) {
  return apiRequest<Workout>(`/api/v1/workouts/${encodeURIComponent(workoutId)}/start`, { method: "POST", token, body: {} });
}

export function finishWorkout(token: string, workoutId: string) {
  return apiRequest<Workout>(`/api/v1/workouts/${encodeURIComponent(workoutId)}/finish`, { method: "POST", token, body: {} });
}

export function addWorkoutSet(token: string, workoutId: string, workoutExerciseId: string, input: {
  setNumber: number; repetitions: number; weightKg: number; restSeconds: number; rir?: number; rpe?: number; completed?: boolean;
}) {
  return apiRequest<WorkoutSet>(`/api/v1/workouts/${encodeURIComponent(workoutId)}/exercises/${encodeURIComponent(workoutExerciseId)}/sets`, {
    method: "POST", token, body: input
  });
}

export function updateWorkoutSet(token: string, workoutId: string, workoutExerciseId: string, setId: string, input: Partial<Pick<WorkoutSet, "repetitions" | "weightKg" | "restSeconds" | "completed" | "rir" | "rpe">>) {
  return apiRequest<WorkoutSet>(`/api/v1/workouts/${encodeURIComponent(workoutId)}/exercises/${encodeURIComponent(workoutExerciseId)}/sets/${encodeURIComponent(setId)}`, {
    method: "PATCH", token, body: input
  });
}

export function getExerciseProgression(token: string, exerciseId: string) {
  return apiRequest<ExerciseProgression>(`/api/v1/progression/exercises/${encodeURIComponent(exerciseId)}?limit=20`, { token });
}
