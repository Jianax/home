CREATE TABLE IF NOT EXISTS outbox_keys(
 owner_id TEXT PRIMARY KEY REFERENCES accounts(id), material TEXT NOT NULL
) STRICT;
-- next
INSERT OR IGNORE INTO schema_mark(version) VALUES(3);
