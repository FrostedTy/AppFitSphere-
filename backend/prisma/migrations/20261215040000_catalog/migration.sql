BEGIN;
-- AlterTable
ALTER TABLE "exercises" ADD COLUMN     "aliases" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "biomechanics" JSONB,
ADD COLUMN     "catalog_version" INTEGER,
ADD COLUMN     "category" TEXT,
ADD COLUMN     "cue" TEXT,
ADD COLUMN     "difficulty" TEXT,
ADD COLUMN     "english" TEXT,
ADD COLUMN     "equipment" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "kind" TEXT,
ADD COLUMN     "laterality" TEXT,
ADD COLUMN     "media" JSONB,
ADD COLUMN     "movement" TEXT,
ADD COLUMN     "optional_equipment" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "pattern" TEXT,
ADD COLUMN     "resistance" TEXT,
ADD COLUMN     "search_terms" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "secondary" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "source_key" TEXT,
ADD COLUMN     "tracking" TEXT;

-- CreateTable
CREATE TABLE "exercise_favorites" (
    "user_id" UUID NOT NULL,
    "exercise_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exercise_favorites_pkey" PRIMARY KEY ("user_id","exercise_id")
);

-- CreateIndex
CREATE INDEX "exercise_favorites_exercise_id_idx" ON "exercise_favorites"("exercise_id");

-- CreateIndex
CREATE UNIQUE INDEX "exercises_source_key_key" ON "exercises"("source_key");

-- CreateIndex
CREATE INDEX "exercises_official_archived_at_name_id_idx" ON "exercises"("official", "archived_at", "name", "id");

-- CreateIndex
CREATE INDEX "exercises_equipment_idx" ON "exercises" USING GIN ("equipment");

-- CreateIndex
CREATE INDEX "exercises_secondary_idx" ON "exercises" USING GIN ("secondary");

-- CreateIndex
CREATE INDEX "exercises_search_terms_idx" ON "exercises" USING GIN ("search_terms");

-- CreateIndex
CREATE INDEX "exercises_muscle_group_pattern_idx" ON "exercises"("muscle_group", "pattern");

-- AddForeignKey
ALTER TABLE "exercise_favorites" ADD CONSTRAINT "exercise_favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exercise_favorites" ADD CONSTRAINT "exercise_favorites_exercise_id_fkey" FOREIGN KEY ("exercise_id") REFERENCES "exercises"("id") ON DELETE CASCADE ON UPDATE CASCADE;


ALTER TABLE exercises ADD CONSTRAINT official_source CHECK (source_key IS NULL OR official);
-- Normalization for legacy records is also used by search if no terms were supplied.
UPDATE exercises SET search_terms = ARRAY[trim(regexp_replace(translate(lower(name),
 'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc'), '[^a-z0-9]+',' ','g'))];
COMMIT;
