-- The earliest instant the account's Pro entitlement ends, cached on the account so a plan read needs no
-- query. NULL means no billing-derived expiry (manual Pro, or a renewing subscription). Written in the same
-- batch as the plan by utils/billing/store.ts, so it always matches the reference rows.
ALTER TABLE users ADD COLUMN pro_until INTEGER;
