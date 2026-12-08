BEGIN;
SET LOCAL search_path=nutriapp,pg_catalog;
CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  hits BIGINT NOT NULL CHECK (hits >= 0),
  expires BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS rate_limits_expiry ON rate_limits(expires);
ALTER TABLE rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON rate_limits FROM PUBLIC, anon, authenticated;
INSERT INTO store_migrations VALUES ('security-v1') ON CONFLICT DO NOTHING;
COMMIT;
