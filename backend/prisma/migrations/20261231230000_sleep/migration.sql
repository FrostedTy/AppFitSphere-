BEGIN;
ALTER TABLE consents
  DROP CONSTRAINT consent_valid,
  ADD CONSTRAINT consent_valid CHECK (purpose IN ('body', 'meal_ai', 'sleep') AND version > 0 AND (revoked_at IS NULL OR revoked_at >= accepted_at));
CREATE TABLE sleep_entries (
  id UUID NOT NULL,
  user_id UUID NOT NULL,
  source TEXT NOT NULL DEFAULT 'MANUAL',
  slept_at TIMESTAMP(3) NOT NULL,
  woke_at TIMESTAMP(3) NOT NULL,
  slept_offset INTEGER NOT NULL,
  woke_offset INTEGER NOT NULL,
  awake_minutes INTEGER,
  quality INTEGER,
  edited_at TIMESTAMP(3),
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT sleep_entries_pkey PRIMARY KEY (id),
  CONSTRAINT sleep_entries_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT sleep_period_valid CHECK (woke_at > slept_at AND woke_at <= slept_at + INTERVAL '24 hours'),
  CONSTRAINT sleep_awake_valid CHECK (awake_minutes >= 0),
  CONSTRAINT sleep_quality_valid CHECK (quality BETWEEN 1 AND 5)
);
CREATE INDEX sleep_entries_user_id_woke_at_id_idx ON sleep_entries(user_id, woke_at, id);
COMMIT;
