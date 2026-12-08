BEGIN;
SET LOCAL search_path=nutriapp,pg_catalog;
CREATE TABLE IF NOT EXISTS shipping_account (
  id INTEGER PRIMARY KEY CHECK(id=1),
  owner_email TEXT NOT NULL,
  encrypted TEXT,
  updated BIGINT NOT NULL
);
ALTER TABLE shipping_account ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON shipping_account FROM PUBLIC, anon, authenticated;
INSERT INTO store_migrations VALUES ('shipping-account-v1') ON CONFLICT DO NOTHING;
COMMIT;
