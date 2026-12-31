BEGIN;
ALTER TABLE users
  ADD COLUMN water_goal_ml INTEGER,
  ADD COLUMN goals_set_at TIMESTAMP(3),
  ADD CONSTRAINT water_goal_valid CHECK (water_goal_ml > 0);
CREATE TABLE water_entries (
  id UUID NOT NULL,
  user_id UUID NOT NULL,
  ml INTEGER NOT NULL,
  consumed_at TIMESTAMP(3) NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT water_entries_pkey PRIMARY KEY (id),
  CONSTRAINT water_entries_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT water_ml_valid CHECK (ml > 0)
);
CREATE INDEX water_entries_user_id_consumed_at_idx ON water_entries(user_id, consumed_at);
COMMIT;
