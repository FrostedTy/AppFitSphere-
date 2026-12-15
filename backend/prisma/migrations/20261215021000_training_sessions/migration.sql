BEGIN;
-- AlterTable
ALTER TABLE "workouts" ADD COLUMN     "template_id" UUID,
ADD COLUMN     "template_version" INTEGER;

-- AlterTable
ALTER TABLE "exercises" ADD COLUMN     "archived_at" TIMESTAMP(3),
ADD COLUMN     "official" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "owner_id" UUID;

-- AlterTable
ALTER TABLE "workout_exercises" ADD COLUMN     "exercise_name" TEXT,
ADD COLUMN     "instructions" TEXT,
ADD COLUMN     "muscle_group" TEXT;

-- AlterTable
ALTER TABLE "workout_sets" ADD COLUMN     "rir" INTEGER,
ADD COLUMN     "rpe" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "workout_templates" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "split" VARCHAR(20),
    "notes" TEXT,
    "weekdays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "version" INTEGER NOT NULL DEFAULT 1,
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "workout_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "template_exercises" (
    "id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "exercise_id" UUID NOT NULL,
    "order" INTEGER NOT NULL,
    "notes" TEXT,

    CONSTRAINT "template_exercises_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "set_prescriptions" (
    "id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "set_number" INTEGER NOT NULL,
    "repetitions" INTEGER,
    "weight_kg" DECIMAL(8,2),
    "rest_seconds" INTEGER,
    "rir" INTEGER,
    "rpe" DOUBLE PRECISION,

    CONSTRAINT "set_prescriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "hash" TEXT NOT NULL,
    "session_id" UUID NOT NULL,
    "used_at" TIMESTAMP(3),
    "request_hash" TEXT,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("hash")
);

-- CreateTable
CREATE TABLE "mutation_receipts" (
    "user_id" UUID NOT NULL,
    "key" UUID NOT NULL,
    "digest" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mutation_receipts_pkey" PRIMARY KEY ("user_id","key")
);

-- CreateIndex
CREATE INDEX "workout_templates_user_id_archived_at_idx" ON "workout_templates"("user_id", "archived_at");

-- CreateIndex
CREATE INDEX "template_exercises_exercise_id_idx" ON "template_exercises"("exercise_id");

-- CreateIndex
CREATE UNIQUE INDEX "template_exercises_template_id_order_key" ON "template_exercises"("template_id", "order");

-- CreateIndex
CREATE UNIQUE INDEX "set_prescriptions_item_id_set_number_key" ON "set_prescriptions"("item_id", "set_number");

-- CreateIndex
CREATE INDEX "auth_sessions_user_id_expires_at_idx" ON "auth_sessions"("user_id", "expires_at");

-- CreateIndex
CREATE INDEX "refresh_tokens_session_id_idx" ON "refresh_tokens"("session_id");

-- CreateIndex
CREATE INDEX "mutation_receipts_created_at_idx" ON "mutation_receipts"("created_at");

-- CreateIndex
CREATE INDEX "workouts_template_id_idx" ON "workouts"("template_id");

-- CreateIndex
CREATE INDEX "workouts_user_id_finished_at_idx" ON "workouts"("user_id", "finished_at");

-- CreateIndex
CREATE INDEX "exercises_owner_id_archived_at_idx" ON "exercises"("owner_id", "archived_at");

-- AddForeignKey
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "workout_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercises" ADD CONSTRAINT "exercises_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workout_templates" ADD CONSTRAINT "workout_templates_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_exercises" ADD CONSTRAINT "template_exercises_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "workout_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "template_exercises" ADD CONSTRAINT "template_exercises_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "set_prescriptions" ADD CONSTRAINT "set_prescriptions_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "template_exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "auth_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mutation_receipts" ADD CONSTRAINT "mutation_receipts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Legacy exercises have no provable owner. Preserve every reference without publishing them.
UPDATE exercises SET archived_at = CURRENT_TIMESTAMP;
ALTER TABLE exercises ADD CONSTRAINT exercise_scope CHECK (
  (official AND owner_id IS NULL) OR
  (NOT official AND (owner_id IS NOT NULL OR archived_at IS NOT NULL))
);
UPDATE workout_exercises AS w SET exercise_name=e.name, muscle_group=e.muscle_group,
  instructions=e.instructions FROM exercises AS e WHERE e.id=w.exercise_id;
ALTER TABLE workout_exercises ALTER COLUMN exercise_name SET NOT NULL;

ALTER TABLE workout_sets ADD CONSTRAINT effort_range CHECK
  (rir BETWEEN 0 AND 10 AND rpe BETWEEN 1 AND 10);
ALTER TABLE set_prescriptions ADD CONSTRAINT target_range CHECK
  (rir BETWEEN 0 AND 10 AND rpe BETWEEN 1 AND 10 AND set_number BETWEEN 1 AND 100);
ALTER TABLE workout_templates ADD CONSTRAINT valid_days CHECK
  (weekdays <@ ARRAY[1,2,3,4,5,6,7]);
COMMIT;
