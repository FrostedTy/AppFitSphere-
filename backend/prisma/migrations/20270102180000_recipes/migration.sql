BEGIN;
CREATE TABLE recipes (
  user_id UUID NOT NULL,
  id UUID NOT NULL,
  rev UUID NOT NULL,
  name TEXT NOT NULL,
  servings INTEGER NOT NULL,
  minutes INTEGER,
  method TEXT,
  ready_grams DECIMAL(10,2),
  ingredients JSONB NOT NULL,
  CONSTRAINT recipes_pkey PRIMARY KEY (user_id, id),
  CONSTRAINT recipes_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
);
COMMIT;
