import { Router } from "express";
import {
  addBatch,
  filterOptions,
  favorite,
  getExercise,
  listTemplates,
  getTemplate,
  createTemplate,
  updateTemplate,
  archiveTemplate,
  duplicateTemplate,
  runTemplate,
  addExerciseToWorkout,
  addSet,
  createExercise,
  createWorkout,
  deleteExercise,
  deleteSet,
  deleteWorkout,
  finishWorkout,
  getExerciseProgression,
  getWorkout,
  listExercises,
  listWorkouts,
  removeExerciseFromWorkout,
  startWorkout,
  updateExercise,
  updateSet,
  updateWorkout,
  updateWorkoutExercise,
} from "../controllers/workouts.controller.js";

import { plansRouter } from "../controllers/plans.js";
import { syncExecution } from "../controllers/execution.js";
const router = Router();
router.put("/execution", syncExecution);
router.use("/plans", plansRouter);

router.get("/templates", listTemplates);
router.post("/templates", createTemplate);
router.get("/templates/:id", getTemplate);
router.patch("/templates/:id", updateTemplate);
router.delete("/templates/:id", archiveTemplate);
router.post("/templates/:id/duplicate", duplicateTemplate);
router.post("/templates/:id/sessions", runTemplate);
router.get("/exercises/filters", filterOptions);
router.put("/exercises/:exerciseId/favorite", favorite);
router.delete("/exercises/:exerciseId/favorite", favorite);
router.post("/workouts/:workoutId/exercises/batch", addBatch);
router.get("/exercises/:exerciseId", getExercise);
router.get("/exercises", listExercises);
router.post("/exercises", createExercise);
router.patch("/exercises/:exerciseId", updateExercise);
router.delete("/exercises/:exerciseId", deleteExercise);

// A identidade do dono é req.auth.userId, nunca um userId informado pelo cliente.
router.get("/progression/exercises/:exerciseId", getExerciseProgression);
router.get("/workouts", listWorkouts);
router.post("/workouts", createWorkout);
router.get("/workouts/:workoutId", getWorkout);
router.patch("/workouts/:workoutId", updateWorkout);
router.delete("/workouts/:workoutId", deleteWorkout);
router.post("/workouts/:workoutId/start", startWorkout);
router.post("/workouts/:workoutId/finish", finishWorkout);

router.post("/workouts/:workoutId/exercises", addExerciseToWorkout);
router.patch("/workouts/:workoutId/exercises/:workoutExerciseId", updateWorkoutExercise);
router.delete("/workouts/:workoutId/exercises/:workoutExerciseId", removeExerciseFromWorkout);
router.post("/workouts/:workoutId/exercises/:workoutExerciseId/sets", addSet);
router.patch("/workouts/:workoutId/exercises/:workoutExerciseId/sets/:setId", updateSet);
router.delete("/workouts/:workoutId/exercises/:workoutExerciseId/sets/:setId", deleteSet);

export default router;
