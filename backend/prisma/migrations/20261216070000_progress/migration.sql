BEGIN;
ALTER TABLE body_weight_entries ADD COLUMN measurements JSONB, ALTER COLUMN weight_kg DROP NOT NULL;
ALTER TABLE body_weight_entries ADD CONSTRAINT body_observation CHECK (weight_kg IS NOT NULL OR (measurements IS NOT NULL AND jsonb_typeof(measurements)='object' AND measurements <> '{}'::jsonb));
CREATE INDEX body_weight_entries_user_id_measured_at_id_idx ON body_weight_entries(user_id,measured_at,id);
CREATE INDEX workouts_user_id_finished_at_id_idx ON workouts(user_id,finished_at,id);
DROP INDEX workouts_user_id_finished_at_idx;
DROP INDEX body_weight_entries_user_id_measured_at_idx;
COMMIT;
