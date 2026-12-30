-- Google sign-in. `sub` is Google's stable account id and is the only thing kept about the Google account.
-- One Google account per Kalmate account, and one Kalmate account per Google account.
CREATE TABLE IF NOT EXISTS google_accounts (
  sub TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id),
  created_at TEXT NOT NULL
);
