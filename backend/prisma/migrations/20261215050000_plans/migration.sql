BEGIN;
-- AlterTable
ALTER TABLE "users" ADD COLUMN     "training_options" JSONB;

-- AlterTable
ALTER TABLE "workouts" ADD COLUMN     "prescription" JSONB;

-- AlterTable
ALTER TABLE "workout_templates" ADD COLUMN     "plan_id" UUID,
ADD COLUMN     "position" INTEGER;

-- AlterTable
ALTER TABLE "set_prescriptions" ADD COLUMN     "added_kg" DOUBLE PRECISION,
ADD COLUMN     "assistance_kg" DOUBLE PRECISION,
ADD COLUMN     "bodyweight" BOOLEAN,
ADD COLUMN     "kind" TEXT NOT NULL DEFAULT 'work',
ADD COLUMN     "max_reps" INTEGER,
ADD COLUMN     "meters" DOUBLE PRECISION,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "seconds" INTEGER;

-- CreateTable
CREATE TABLE "training_plans" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "goal" TEXT,
    "notes" TEXT,
    "split" TEXT,
    "available" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "active" BOOLEAN,
    "version" INTEGER NOT NULL DEFAULT 1,
    "archived_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "training_plans_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "training_plans_user_id_updated_at_idx" ON "training_plans"("user_id", "updated_at");

-- CreateIndex
CREATE UNIQUE INDEX "training_plans_user_id_active_key" ON "training_plans"("user_id", "active");

-- CreateIndex
CREATE INDEX "workout_templates_plan_id_position_idx" ON "workout_templates"("plan_id", "position");

-- AddForeignKey
ALTER TABLE "training_plans" ADD CONSTRAINT "training_plans_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "workout_templates" ADD CONSTRAINT "workout_templates_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "training_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE training_plans ADD CONSTRAINT active_plan_valid CHECK (active IS NULL OR (active AND archived_at IS NULL));
COMMIT;
