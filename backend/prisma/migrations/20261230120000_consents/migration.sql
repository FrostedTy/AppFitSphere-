BEGIN;
CREATE TABLE consents (
  id UUID NOT NULL,
  user_id UUID NOT NULL,
  purpose TEXT NOT NULL,
  version INTEGER NOT NULL,
  accepted_at TIMESTAMP(3) NOT NULL,
  recorded_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  revoked_at TIMESTAMP(3),
  CONSTRAINT consents_pkey PRIMARY KEY (id),
  CONSTRAINT consents_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT consent_valid CHECK (purpose IN ('body', 'meal_ai') AND version > 0 AND (revoked_at IS NULL OR revoked_at >= accepted_at))
);
CREATE INDEX consents_user_id_purpose_recorded_at_idx ON consents(user_id, purpose, recorded_at);
COMMIT;
