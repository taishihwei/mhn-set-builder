-- Community builds schema (Cloudflare D1, database "mhnice-community").
-- Apply once when provisioning; see docs/community-builds.md.
-- The API also creates these tables lazily (CREATE TABLE IF NOT EXISTS)
-- so a fresh database works without a manual migration step.

CREATE TABLE IF NOT EXISTS builds (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  author TEXT NOT NULL DEFAULT '',
  code TEXT NOT NULL,
  weapon_id TEXT NOT NULL,
  weapon_type TEXT NOT NULL,
  style TEXT,
  skills TEXT NOT NULL DEFAULT '[]',
  search_text TEXT NOT NULL DEFAULT '',
  likes INTEGER NOT NULL DEFAULT 0,
  reports INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'visible',
  delete_token_hash TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  source_url TEXT
);

CREATE INDEX IF NOT EXISTS idx_builds_status_created ON builds (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_builds_status_likes ON builds (status, likes DESC);
CREATE INDEX IF NOT EXISTS idx_builds_weapon_type ON builds (weapon_type);
CREATE INDEX IF NOT EXISTS idx_builds_ip_created ON builds (ip_hash, created_at DESC);

CREATE TABLE IF NOT EXISTS build_likes (
  build_id TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (build_id, ip_hash)
);

CREATE TABLE IF NOT EXISTS build_reports (
  build_id TEXT NOT NULL,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (build_id, ip_hash)
);

-- Privacy-light product analytics: daily aggregate counters only.
-- No IP address, user agent, cookie or visitor identifier is stored.
CREATE TABLE IF NOT EXISTS analytics_daily (
  day TEXT NOT NULL,
  event TEXT NOT NULL,
  view TEXT NOT NULL,
  locale TEXT NOT NULL,
  source TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, event, view, locale, source)
);

CREATE INDEX IF NOT EXISTS idx_analytics_daily_day ON analytics_daily (day DESC);
