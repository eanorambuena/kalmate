-- Per-reference billing state. Migration 0004 is already pushed, so this adds to it rather than editing it.
--
-- billing_refs holds one row per provider reference (one per checkout or subscription). A user is Pro while
-- ANY of their rows is entitled: status 'active' or 'canceling', and paid_until is null or in the future.
-- The plan is recomputed from all of a user's rows, never written from a single event.
ALTER TABLE billing_refs ADD COLUMN status TEXT NOT NULL DEFAULT 'pending';
ALTER TABLE billing_refs ADD COLUMN paid_until INTEGER;
ALTER TABLE billing_refs ADD COLUMN lease_until INTEGER;
ALTER TABLE billing_refs ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0;
CREATE INDEX IF NOT EXISTS billing_refs_user_status ON billing_refs (user_id, status);

-- A per-event nonce. An event is applied only by the batch whose insert won this row, so a duplicate
-- delivery (or a concurrent one) changes nothing.
ALTER TABLE billing_events ADD COLUMN nonce TEXT NOT NULL DEFAULT '';
