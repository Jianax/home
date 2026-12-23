CREATE TABLE IF NOT EXISTS space_versions(
 owner_id TEXT NOT NULL REFERENCES accounts(id), module TEXT NOT NULL, item_id TEXT NOT NULL, revision INTEGER NOT NULL,
 kind TEXT NOT NULL CHECK(kind IN ('opinion','file')), name TEXT NOT NULL, object_key TEXT NOT NULL UNIQUE,
 bytes INTEGER NOT NULL, modified INTEGER NOT NULL, request_id TEXT NOT NULL, digest TEXT NOT NULL,
 PRIMARY KEY(owner_id,module,item_id,revision), UNIQUE(owner_id,request_id)
) STRICT;
-- next
CREATE INDEX IF NOT EXISTS version_time ON space_versions(owner_id,module,modified);
-- next
CREATE TABLE IF NOT EXISTS reservations(
 owner_id TEXT NOT NULL REFERENCES accounts(id), request_id TEXT NOT NULL, object_key TEXT NOT NULL UNIQUE,
 item_id TEXT NOT NULL, digest TEXT NOT NULL, bytes INTEGER NOT NULL, until_ms INTEGER NOT NULL,
 PRIMARY KEY(owner_id,request_id)
) STRICT;
-- next
INSERT OR IGNORE INTO schema_mark(version) VALUES(2);
