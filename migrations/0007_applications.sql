-- A web submission references the same decision record as manual mail intake.
-- No identities, permissions, media versions or sessions change in this migration.
CREATE TABLE IF NOT EXISTS application_notes(
 ref TEXT PRIMARY KEY CHECK(length(ref)=19),
 receipt_id TEXT NOT NULL REFERENCES receipts(id),
 submitter TEXT REFERENCES accounts(id),
 purpose TEXT NOT NULL CHECK(length(purpose) BETWEEN 1 AND 480),
 team TEXT NOT NULL DEFAULT '' CHECK(length(team)<=60),
 fingerprint TEXT NOT NULL,
 submitted INTEGER NOT NULL
) STRICT;
-- next
CREATE INDEX IF NOT EXISTS notes_by_receipt ON application_notes(receipt_id,submitted);
-- next
CREATE INDEX IF NOT EXISTS receipts_by_applicant ON receipts(username,module,status);
-- next
-- The compose identity is private to staff. No OAuth token, credentials or domain routing here.
CREATE TABLE IF NOT EXISTS site_outbox(
 id INTEGER PRIMARY KEY CHECK(id=1),
 address TEXT NOT NULL,
 updated INTEGER NOT NULL
) STRICT;
-- next
INSERT OR IGNORE INTO schema_mark(version) VALUES(7);
