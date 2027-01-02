BEGIN;
CREATE TABLE menu_items (
  user_id UUID NOT NULL,
  id UUID NOT NULL,
  state TEXT NOT NULL,
  day TEXT,
  meal TEXT,
  name TEXT,
  recipe_id UUID,
  portions DECIMAL(5,2),
  cook DECIMAL(5,2),
  dish JSONB,
  decided_at TIMESTAMP(3) NOT NULL,
  CONSTRAINT menu_items_pkey PRIMARY KEY (user_id, id),
  CONSTRAINT menu_items_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
);
COMMIT;
