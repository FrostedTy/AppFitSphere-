BEGIN;
CREATE TABLE pantry_items (
  user_id UUID NOT NULL,
  id UUID NOT NULL,
  state TEXT NOT NULL,
  name TEXT,
  place TEXT,
  amount DECIMAL(10,2),
  unit TEXT,
  label_date TEXT,
  opened_on TEXT,
  note TEXT,
  food_id INTEGER,
  decided_at TIMESTAMP(3) NOT NULL,
  CONSTRAINT pantry_items_pkey PRIMARY KEY (user_id, id),
  CONSTRAINT pantry_items_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
);
COMMIT;
