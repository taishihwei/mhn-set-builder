/**
 * D1 access for community builds. Tables are created lazily on first use
 * (same DDL as functions/schema.sql) so provisioning a fresh database
 * needs no manual migration; the SQL file remains the documented schema.
 */

const DDL = [
  `CREATE TABLE IF NOT EXISTS builds (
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
  )`,
  "CREATE INDEX IF NOT EXISTS idx_builds_status_created ON builds (status, created_at DESC)",
  "CREATE INDEX IF NOT EXISTS idx_builds_status_likes ON builds (status, likes DESC)",
  "CREATE INDEX IF NOT EXISTS idx_builds_weapon_type ON builds (weapon_type)",
  "CREATE INDEX IF NOT EXISTS idx_builds_ip_created ON builds (ip_hash, created_at DESC)",
  `CREATE TABLE IF NOT EXISTS build_likes (
    build_id TEXT NOT NULL,
    ip_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (build_id, ip_hash)
  )`,
  `CREATE TABLE IF NOT EXISTS build_reports (
    build_id TEXT NOT NULL,
    ip_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (build_id, ip_hash)
  )`,
  `CREATE TABLE IF NOT EXISTS analytics_daily (
    day TEXT NOT NULL,
    event TEXT NOT NULL,
    view TEXT NOT NULL,
    locale TEXT NOT NULL,
    source TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, event, view, locale, source)
  )`,
  "CREATE INDEX IF NOT EXISTS idx_analytics_daily_day ON analytics_daily (day DESC)",
];

let schemaReady = null;

export function ensureSchema(db) {
  if (!schemaReady) {
    schemaReady = (async () => {
      try {
        await db.batch(DDL.map((sql) => db.prepare(sql)));
      } catch (error) {
        // The DDL batch is a write and can fail transiently (observed as
        // Worker exception 1101 from some colos) even though the tables
        // already exist in production. Only fail when the schema is
        // actually missing.
        try {
          await db.prepare("SELECT 1 FROM builds LIMIT 1").first();
          await db.prepare("SELECT 1 FROM analytics_daily LIMIT 1").first();
          return;
        } catch {
          schemaReady = null;
          throw error;
        }
      }
      // Migration for databases created before source_url existed.
      try {
        await db.prepare("ALTER TABLE builds ADD COLUMN source_url TEXT").run();
      } catch {
        /* column already exists */
      }
    })();
  }
  return schemaReady;
}
