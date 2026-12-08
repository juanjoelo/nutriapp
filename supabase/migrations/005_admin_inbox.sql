BEGIN;
SET LOCAL search_path=nutriapp,pg_catalog;
CREATE TABLE IF NOT EXISTS admin_inbox (
  id TEXT PRIMARY KEY,
  event_key TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK(target_type IN ('order','appointment')),
  target_id TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  created BIGINT NOT NULL,
  read_at BIGINT,
  deleted_at BIGINT
);
CREATE INDEX IF NOT EXISTS admin_inbox_recent ON admin_inbox(deleted_at,created DESC,id);
CREATE INDEX IF NOT EXISTS admin_inbox_unread ON admin_inbox(deleted_at,read_at);
ALTER TABLE admin_inbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON admin_inbox FROM PUBLIC, anon, authenticated;
INSERT INTO store_migrations VALUES('admin-inbox-v1') ON CONFLICT DO NOTHING;
COMMIT;
