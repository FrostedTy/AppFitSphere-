BEGIN;
ALTER TABLE training_plans ADD COLUMN scheduled_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
-- The days of an existing plan cannot have changed after its last change.
UPDATE training_plans SET scheduled_at = updated_at;
CREATE TABLE day_changes (
  id UUID NOT NULL,
  user_id UUID NOT NULL,
  plan_id UUID NOT NULL,
  template_id UUID NOT NULL,
  from_day INTEGER NOT NULL,
  to_day INTEGER NOT NULL,
  opened BOOLEAN NOT NULL,
  rule INTEGER NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  undone_at TIMESTAMP(3),
  CONSTRAINT day_changes_pkey PRIMARY KEY (id),
  CONSTRAINT day_changes_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT day_changes_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES training_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT day_changes_template_id_fkey FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT day_change_valid CHECK (
    from_day BETWEEN 1 AND 7 AND to_day BETWEEN 1 AND 7 AND from_day <> to_day AND rule > 0
  )
);
CREATE INDEX day_changes_user_id_plan_id_created_at_idx ON day_changes(user_id, plan_id, created_at);
CREATE INDEX day_changes_template_id_idx ON day_changes(template_id);
COMMIT;
