ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "reset_day_overrides" jsonb DEFAULT '{}'::jsonb NOT NULL;
