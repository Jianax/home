-- Install once on a new portal database. This migration never provisions users.
CREATE TABLE IF NOT EXISTS accounts(
 id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, owner INTEGER NOT NULL CHECK(owner IN (0,1)),
 status TEXT NOT NULL CHECK(status IN ('pending','active','disabled')),
 salt TEXT NOT NULL, verifier TEXT NOT NULL, cost INTEGER NOT NULL,
 activated INTEGER, quota INTEGER NOT NULL DEFAULT 0 CHECK(quota>=0),
 revision INTEGER NOT NULL DEFAULT 1, created INTEGER NOT NULL, last_login INTEGER,
 CHECK(owner=0 OR status<>'disabled')
) STRICT;
-- next
CREATE UNIQUE INDEX IF NOT EXISTS only_owner ON accounts(owner) WHERE owner=1;
-- next
CREATE TRIGGER IF NOT EXISTS fixed_identity BEFORE UPDATE OF id,owner,username ON accounts
 WHEN OLD.id<>NEW.id OR OLD.owner<>NEW.owner OR OLD.username<>NEW.username
 BEGIN SELECT RAISE(ABORT,'fixed identity'); END;
-- next
CREATE TRIGGER IF NOT EXISTS keep_owner BEFORE DELETE ON accounts WHEN OLD.owner=1
 BEGIN SELECT RAISE(ABORT,'owner protected'); END;
-- next
CREATE TABLE IF NOT EXISTS activations(
 user_id TEXT PRIMARY KEY REFERENCES accounts(id), digest TEXT NOT NULL UNIQUE,
 expires INTEGER NOT NULL, used INTEGER
) STRICT;
-- next
CREATE TABLE IF NOT EXISTS sessions(
 id TEXT PRIMARY KEY, digest TEXT NOT NULL UNIQUE, user_id TEXT NOT NULL REFERENCES accounts(id),
 mode TEXT NOT NULL CHECK(mode IN ('change','full')), created INTEGER NOT NULL,
 last_seen INTEGER NOT NULL, expires INTEGER NOT NULL, ended INTEGER, device TEXT NOT NULL
) STRICT;
-- next
CREATE INDEX IF NOT EXISTS session_user ON sessions(user_id,ended,expires);
-- next
CREATE TABLE IF NOT EXISTS grants(
 user_id TEXT NOT NULL REFERENCES accounts(id), scope TEXT NOT NULL, granted INTEGER NOT NULL, issuer TEXT NOT NULL,
 PRIMARY KEY(user_id,scope)
) STRICT;
-- next
CREATE TABLE IF NOT EXISTS receipts(
 id TEXT PRIMARY KEY, ref TEXT NOT NULL UNIQUE, username TEXT NOT NULL COLLATE NOCASE,
 module TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending','more','approved','rejected')),
 account_id TEXT REFERENCES accounts(id), revision INTEGER NOT NULL DEFAULT 1, received INTEGER NOT NULL,
 changed INTEGER NOT NULL, reviewer TEXT NOT NULL REFERENCES accounts(id)
) STRICT;
-- next
CREATE TABLE IF NOT EXISTS activity(
 id INTEGER PRIMARY KEY, at INTEGER NOT NULL, actor TEXT, subject TEXT, module TEXT,
 action TEXT NOT NULL, result TEXT NOT NULL, ref TEXT
) STRICT;
-- next
CREATE INDEX IF NOT EXISTS by_time ON activity(at);
-- next
CREATE INDEX IF NOT EXISTS by_user ON activity(subject,at);
-- next
CREATE INDEX IF NOT EXISTS by_module ON activity(module,at);
-- next
CREATE TABLE IF NOT EXISTS throttles(bucket TEXT NOT NULL PRIMARY KEY,until_ms INTEGER NOT NULL,attempts INTEGER NOT NULL) STRICT;
-- next
CREATE INDEX IF NOT EXISTS throttle_expiry ON throttles(until_ms);
-- next
-- Stable sentinel row. A failed precondition aborts the entire D1 batch.
CREATE TABLE IF NOT EXISTS gates(id INTEGER PRIMARY KEY CHECK(id=1), ok INTEGER NOT NULL CONSTRAINT portal_precondition CHECK(ok=1)) STRICT;
-- next
CREATE TABLE IF NOT EXISTS schema_mark(version INTEGER PRIMARY KEY) STRICT;
-- next
INSERT OR IGNORE INTO schema_mark(version) VALUES(1);
