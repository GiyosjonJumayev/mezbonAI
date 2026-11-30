-- The administrator's console: activities ("yo‘nalishlar") added without a new release, and automatic verification.

-- Added alongside the built-in activities. Names in every language the site speaks; a missing one falls back to English.
CREATE TABLE categories (
  key             TEXT PRIMARY KEY CHECK (key ~ '^[a-z][a-z0-9_]{1,30}$'),
  i18n            JSONB NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- How a provider got the verified mark: by an administrator, or by the automatic rules.
-- 'denied' is an administrator's "no": the automatic rules never verify that provider again.
ALTER TABLE hosts ADD COLUMN verified_by TEXT CHECK (verified_by IS NULL OR verified_by IN ('admin','auto','denied'));
UPDATE hosts SET verified_by = 'admin' WHERE verified_at IS NOT NULL;
