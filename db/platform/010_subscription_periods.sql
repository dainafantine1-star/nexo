ALTER TABLE service_subscriptions ADD COLUMN current_period_end TEXT;
ALTER TABLE service_subscriptions ADD COLUMN cancel_at_period_end INTEGER NOT NULL DEFAULT 0;
