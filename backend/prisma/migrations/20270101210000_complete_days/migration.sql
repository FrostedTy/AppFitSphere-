BEGIN;
CREATE TABLE complete_days (
  user_id UUID NOT NULL,
  day DATE NOT NULL,
  complete BOOLEAN NOT NULL,
  decided_at TIMESTAMP(3) NOT NULL,
  CONSTRAINT complete_days_pkey PRIMARY KEY (user_id, day),
  CONSTRAINT complete_days_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
);
COMMIT;
