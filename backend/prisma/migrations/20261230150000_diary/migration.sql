BEGIN;
ALTER TYPE "MealSource" ADD VALUE 'MANUAL';
ALTER TABLE meals
  ALTER COLUMN calories DROP NOT NULL,
  ALTER COLUMN protein_grams DROP NOT NULL,
  ALTER COLUMN carbohydrates_grams DROP NOT NULL,
  ALTER COLUMN fat_grams DROP NOT NULL,
  ADD COLUMN kind TEXT,
  ADD COLUMN portion TEXT,
  ADD COLUMN edited_at TIMESTAMP(3),
  ADD CONSTRAINT meal_kind_valid CHECK (kind IN ('breakfast', 'lunch', 'dinner', 'snack'));
CREATE TABLE favorite_meals (
  id UUID NOT NULL,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  kind TEXT,
  portion TEXT,
  calories DECIMAL(10,2),
  protein_grams DECIMAL(10,2),
  carbohydrates_grams DECIMAL(10,2),
  fat_grams DECIMAL(10,2),
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT favorite_meals_pkey PRIMARY KEY (id),
  CONSTRAINT favorite_meals_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT favorite_meal_kind_valid CHECK (kind IN ('breakfast', 'lunch', 'dinner', 'snack'))
);
CREATE INDEX favorite_meals_user_id_created_at_idx ON favorite_meals(user_id, created_at);
COMMIT;
