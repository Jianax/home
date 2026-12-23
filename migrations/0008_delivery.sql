-- Only a trusted operator can pair a dispatcher. No message bodies or bearer credentials in D1.
CREATE TABLE IF NOT EXISTS delivery_agent(
 id INTEGER PRIMARY KEY CHECK(id=1) REFERENCES site_outbox(id),
 fingerprint TEXT NOT NULL CHECK(length(fingerprint)=43),
 last_seen INTEGER, enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1))
) STRICT;
-- next
CREATE TABLE IF NOT EXISTS delivery_jobs(
 id TEXT PRIMARY KEY, dedup TEXT NOT NULL UNIQUE,
 kind TEXT NOT NULL CHECK(kind IN ('application','setup','reset','test')),
 account TEXT NOT NULL REFERENCES accounts(id), revision INTEGER, receipt TEXT REFERENCES receipts(id),
 state TEXT NOT NULL DEFAULT 'ready' CHECK(state IN ('ready','sending','sent','failed','stale')),
 created INTEGER NOT NULL, claimed INTEGER, completed INTEGER
) STRICT;
-- next
CREATE INDEX IF NOT EXISTS delivery_pending ON delivery_jobs(state,created);
-- next
CREATE INDEX IF NOT EXISTS delivery_by_user ON delivery_jobs(account,kind,created);
-- next
INSERT OR IGNORE INTO schema_mark(version) VALUES(8);
