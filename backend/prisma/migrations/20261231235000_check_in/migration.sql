BEGIN;
ALTER TABLE consents
  DROP CONSTRAINT consent_valid,
  ADD CONSTRAINT consent_valid CHECK (purpose IN ('body', 'meal_ai', 'sleep', 'check_in') AND version > 0 AND (revoked_at IS NULL OR revoked_at >= accepted_at));
CREATE TABLE check_ins (
  id UUID NOT NULL,
  user_id UUID NOT NULL,
  day DATE NOT NULL,
  energy INTEGER,
  energy_at TIMESTAMP(3),
  fatigue INTEGER,
  fatigue_at TIMESTAMP(3),
  stress INTEGER,
  stress_at TIMESTAMP(3),
  recovery INTEGER,
  recovery_at TIMESTAMP(3),
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT check_ins_pkey PRIMARY KEY (id),
  CONSTRAINT check_ins_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT check_in_answers_valid CHECK (
    energy BETWEEN 1 AND 5 AND fatigue BETWEEN 1 AND 5 AND stress BETWEEN 1 AND 5 AND recovery BETWEEN 1 AND 5
  ),
  CONSTRAINT check_in_not_empty CHECK (COALESCE(energy, fatigue, stress, recovery) IS NOT NULL)
);
CREATE UNIQUE INDEX check_ins_user_id_day_key ON check_ins(user_id, day);
COMMIT;
