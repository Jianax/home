-- The pre-module writer only used personal/{owner}/review/{object}.
-- Reject unfamiliar reservations before assigning a backwards-compatible default.
INSERT INTO gates(id,ok) VALUES(1,CASE WHEN NOT EXISTS(
  SELECT 1 FROM reservations WHERE instr(object_key, 'personal/' || owner_id || '/review/') <> 1
) THEN 1 ELSE 0 END) ON CONFLICT(id) DO UPDATE SET ok=excluded.ok;
-- next
ALTER TABLE reservations ADD COLUMN module TEXT NOT NULL DEFAULT 'review' CHECK(length(module) BETWEEN 1 AND 40);
-- next
CREATE INDEX IF NOT EXISTS reservations_by_module ON reservations(owner_id,module,until_ms);
-- next
CREATE INDEX IF NOT EXISTS reservations_by_expiry ON reservations(owner_id,until_ms);
-- next
CREATE TABLE IF NOT EXISTS workspace_keys(
  owner_id TEXT NOT NULL REFERENCES accounts(id), module TEXT NOT NULL, material TEXT NOT NULL,
  PRIMARY KEY(owner_id,module)
) STRICT;
-- next
-- The original review key stays in outbox_keys so offline clients can finish a saved draft.
INSERT INTO schema_mark(version) VALUES(5);
