BEGIN;
CREATE TABLE load_adjustments (
  id UUID NOT NULL,
  user_id UUID NOT NULL,
  plan_id UUID NOT NULL,
  template_id UUID NOT NULL,
  exercise_id UUID NOT NULL,
  based_on UUID NOT NULL,
  kind TEXT NOT NULL,
  rule INTEGER NOT NULL,
  before JSONB NOT NULL,
  after JSONB NOT NULL,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  undone_at TIMESTAMP(3),
  CONSTRAINT load_adjustments_pkey PRIMARY KEY (id),
  CONSTRAINT load_adjustments_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT load_adjustments_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES training_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT load_adjustments_template_id_fkey FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT load_adjustments_exercise_id_fkey FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT load_adjustment_valid CHECK (
    kind IN ('save', 'keep', 'lower', 'up') AND rule > 0
    AND jsonb_typeof(before) = 'object' AND jsonb_typeof(after) = 'object'
  )
);
CREATE INDEX load_adjustments_user_id_plan_id_created_at_idx ON load_adjustments(user_id, plan_id, created_at);
CREATE INDEX load_adjustments_template_id_idx ON load_adjustments(template_id);
CREATE INDEX load_adjustments_exercise_id_idx ON load_adjustments(exercise_id);
COMMIT;
