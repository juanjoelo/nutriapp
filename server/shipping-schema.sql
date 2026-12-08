CREATE TABLE IF NOT EXISTS shipping_account (
  id INTEGER PRIMARY KEY CHECK(id=1),
  owner_email TEXT NOT NULL,
  encrypted TEXT,
  updated BIGINT NOT NULL
);
