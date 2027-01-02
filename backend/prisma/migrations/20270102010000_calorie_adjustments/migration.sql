BEGIN;
ALTER TABLE consents
  DROP CONSTRAINT consent_valid,
  ADD CONSTRAINT consent_valid CHECK (purpose IN ('body', 'meal_ai', 'sleep', 'check_in', 'calories') AND version > 0 AND (revoked_at IS NULL OR revoked_at >= accepted_at));
CREATE TABLE calorie_adjustments (
  id UUID NOT NULL,
  user_id UUID NOT NULL,
  intent TEXT NOT NULL,
  rule INTEGER NOT NULL,
  before INTEGER NOT NULL,
  suggested INTEGER NOT NULL,
  after INTEGER NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  undone_at TIMESTAMP(3),
  CONSTRAINT calorie_adjustments_pkey PRIMARY KEY (id),
  CONSTRAINT calorie_adjustments_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT calorie_adjustment_valid CHECK (intent IN ('maintain', 'gain', 'lose') AND before > 0 AND suggested > before AND after > before)
);
CREATE INDEX calorie_adjustments_user_id_created_at_idx ON calorie_adjustments(user_id, created_at);
COMMIT;
