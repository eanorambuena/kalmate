-- Accounts. The UNIQUE username is what stops two concurrent registrations from both succeeding.
-- Passwords are stored only as PBKDF2-SHA256 hashes with a per-user salt (see utils/auth/crypto.ts).
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,
  iterations INTEGER NOT NULL,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro')),
  created_at TEXT NOT NULL
);
