BEGIN;
CREATE TABLE ai_usage (
  user_id UUID NOT NULL,
  day DATE NOT NULL,
  count INTEGER NOT NULL,
  CONSTRAINT ai_usage_pkey PRIMARY KEY (user_id),
  CONSTRAINT ai_usage_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE ai_daily_totals (
  day DATE NOT NULL,
  count INTEGER NOT NULL,
  CONSTRAINT ai_daily_totals_pkey PRIMARY KEY (day)
);
COMMIT;
