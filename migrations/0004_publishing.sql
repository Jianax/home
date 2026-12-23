CREATE TABLE IF NOT EXISTS media_assets(
 id TEXT PRIMARY KEY, module TEXT NOT NULL, kind TEXT NOT NULL, object_key TEXT UNIQUE NOT NULL,
 mime TEXT NOT NULL, bytes INTEGER NOT NULL, visibility TEXT NOT NULL CHECK(visibility IN ('public','members')),
 actor TEXT NOT NULL, at INTEGER NOT NULL
) STRICT;
-- next
CREATE INDEX IF NOT EXISTS media_for_module ON media_assets(module,kind,at);
-- next
CREATE TABLE IF NOT EXISTS content_drafts(
 id TEXT PRIMARY KEY, key TEXT NOT NULL, base INTEGER NOT NULL, value TEXT NOT NULL, restore INTEGER,
 actor TEXT NOT NULL, reviewed INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL
) STRICT;
-- next
CREATE TABLE IF NOT EXISTS content_versions(
 key TEXT NOT NULL, revision INTEGER NOT NULL, value TEXT NOT NULL, actor TEXT NOT NULL,
 at INTEGER NOT NULL, draft TEXT NOT NULL UNIQUE, restore INTEGER, PRIMARY KEY(key,revision)
) STRICT;
-- next
CREATE TABLE IF NOT EXISTS media_checks(
 draft TEXT NOT NULL REFERENCES content_drafts(id),session_id TEXT NOT NULL REFERENCES sessions(id),
 seen INTEGER NOT NULL DEFAULT 0,played INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(draft,session_id)
) STRICT;
-- next
INSERT OR IGNORE INTO schema_mark(version) VALUES(4);
