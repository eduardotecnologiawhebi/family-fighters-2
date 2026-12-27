CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY, phone TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
  code_hash TEXT NOT NULL, admin INTEGER NOT NULL DEFAULT 0 CHECK(admin IN(0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN(0,1)), created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_player ON sessions(player_id);
CREATE TABLE IF NOT EXISTS login_attempts (
  bucket TEXT PRIMARY KEY, attempts INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS campaigns (
  player_id TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  fighter_id INTEGER NOT NULL, data TEXT NOT NULL,
  cursor INTEGER NOT NULL CHECK(cursor BETWEEN 0 AND 20), score INTEGER NOT NULL,
  completed INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL,
  PRIMARY KEY(player_id,fighter_id)
);
CREATE TABLE IF NOT EXISTS rooms (
  code TEXT PRIMARY KEY, host_id TEXT NOT NULL REFERENCES players(id),
  guest_id TEXT REFERENCES players(id), host_fighter INTEGER NOT NULL,
  scheme TEXT NOT NULL CHECK(scheme IN('simple','classic')),
  stage TEXT NOT NULL CHECK(stage IN('patio','night')),
  created_at INTEGER NOT NULL, created_day TEXT NOT NULL, expires_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK(status IN('open','closed'))
);
CREATE INDEX IF NOT EXISTS rooms_day ON rooms(created_day);
CREATE INDEX IF NOT EXISTS rooms_expiry ON rooms(expires_at,status);
CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY, room_code TEXT NOT NULL REFERENCES rooms(code),
  host_id TEXT NOT NULL REFERENCES players(id), guest_id TEXT NOT NULL REFERENCES players(id),
  host_fighter INTEGER NOT NULL, guest_fighter INTEGER NOT NULL,
  winner INTEGER NOT NULL CHECK(winner IN(-1,0,1)),
  rounds0 INTEGER NOT NULL, rounds1 INTEGER NOT NULL, finished_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS matches_host ON matches(host_id);
CREATE INDEX IF NOT EXISTS matches_guest ON matches(guest_id);
