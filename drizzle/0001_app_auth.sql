CREATE TABLE accounts (
  user_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT COLLATE NOCASE NOT NULL UNIQUE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','reviewer')),
  status TEXT NOT NULL CHECK(status IN ('active','pending','suspended')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE app_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES accounts(user_id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX app_sessions_user_idx ON app_sessions(user_id);
--> statement-breakpoint
CREATE INDEX app_sessions_expiry_idx ON app_sessions(expires_at);
--> statement-breakpoint
CREATE TABLE auth_rate_limits (
  bucket TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  window_start INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE account_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL REFERENCES accounts(user_id),
  target TEXT NOT NULL REFERENCES accounts(user_id),
  action TEXT NOT NULL,
  created_at TEXT NOT NULL
);
