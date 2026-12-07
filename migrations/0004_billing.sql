-- Billing state shared by every Worker isolate (the same D1 database as accounts and the ticker cache).
-- The conditional writes in utils/billing/store.ts rely on the PRIMARY KEYs and on `status`, so two
-- isolates cannot both win the same checkout slot, the same cancel, or the same webhook event.

-- One row per account. Timestamps are epoch milliseconds.
-- status: pending (checkout created, not paid) | active (paid) | canceling (provider cancel in flight)
--         | canceled. `canceling` is the intermediate state of the cancel transition.
CREATE TABLE IF NOT EXISTS billing_subscriptions (
  user_id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'active', 'canceling', 'canceled')),
  provider_ref TEXT,
  checkout_url TEXT,
  updated_at INTEGER NOT NULL
);

-- Provider reference -> the account that created it. Kept apart from billing_subscriptions because an
-- account can have several checkouts over time; a payment for an older checkout must still find its owner.
CREATE TABLE IF NOT EXISTS billing_refs (
  provider TEXT NOT NULL,
  provider_ref TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (provider, provider_ref)
);

-- Webhook dedupe. event_id is `${provider}:${providerRef}:${status}`; INSERT OR IGNORE claims it once.
CREATE TABLE IF NOT EXISTS billing_events (
  event_id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_ref TEXT NOT NULL,
  user_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('paid', 'canceled', 'failed')),
  received_at INTEGER NOT NULL
);
