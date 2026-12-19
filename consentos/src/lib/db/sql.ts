import fs from "fs";
import path from "path";
import Database from "better-sqlite3";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "consentos.db");

declare global {
  // eslint-disable-next-line no-var
  var __consentosV3Db: Database.Database | undefined;
}

function initSchema(db: Database.Database): void {
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      user_key TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      address TEXT NOT NULL,
      age INTEGER NOT NULL DEFAULT 30,
      guardian_verified INTEGER NOT NULL DEFAULT 0,
      guardian_token TEXT,
      last_active_at TEXT NOT NULL,
      retention_days INTEGER NOT NULL DEFAULT 30,
      retention_expires_at TEXT NOT NULL,
      is_erased INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      product TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS consents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      field TEXT NOT NULL,
      purpose TEXT NOT NULL,
      why_needed_en TEXT NOT NULL,
      why_needed_kn TEXT NOT NULL,
      is_essential INTEGER NOT NULL DEFAULT 0,
      granted INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, field, purpose)
    );

    CREATE TABLE IF NOT EXISTS consent_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      prev_hash TEXT NOT NULL,
      user_id TEXT NOT NULL,
      field TEXT NOT NULL,
      purpose TEXT NOT NULL,
      action TEXT NOT NULL,
      actor TEXT NOT NULL,
      timestamp TEXT NOT NULL,
      hash TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS erasure_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      certificate_id TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      layers_cleared TEXT NOT NULL,
      residual_pii_count INTEGER NOT NULL DEFAULT 0,
      fields_erased TEXT NOT NULL,
      records_anonymised TEXT NOT NULL,
      backup_tombstone_id TEXT,
      hash_proof TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS backup_tombstones (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      erased_at TEXT NOT NULL,
      rule_note TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS access_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'system',
      endpoint TEXT NOT NULL DEFAULT '/api/middleware/access-check',
      record_count INTEGER NOT NULL,
      user_ids_json TEXT NOT NULL,
      fields_accessed TEXT NOT NULL,
      is_honeypot INTEGER NOT NULL DEFAULT 0,
      timestamp TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      detected_at TEXT NOT NULL,
      incident_type TEXT NOT NULL,
      affected_count INTEGER NOT NULL,
      affected_users_json TEXT NOT NULL,
      fields_exposed TEXT NOT NULL,
      fields_safe TEXT NOT NULL,
      containment_action TEXT NOT NULL,
      ai_detailed_report TEXT NOT NULL,
      user_email_preview TEXT NOT NULL,
      user_sms_preview_en TEXT NOT NULL,
      user_sms_preview_kn TEXT NOT NULL,
      regulator_draft TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_security (
      id INTEGER PRIMARY KEY,
      db_locked INTEGER NOT NULL DEFAULT 0,
      lock_reason TEXT,
      locked_at TEXT
    );

    CREATE TABLE IF NOT EXISTS blocked_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      action TEXT NOT NULL,
      field TEXT NOT NULL,
      purpose TEXT NOT NULL,
      reason TEXT NOT NULL,
      timestamp TEXT NOT NULL
    );

    INSERT OR IGNORE INTO system_security (id, db_locked, lock_reason, locked_at)
    VALUES (1, 0, NULL, NULL);
  `);

  // Safe schema migrations for existing SQLite files
  const ensureCols = (
    table: string,
    additions: Array<{ name: string; ddl: string }>
  ) => {
    const existing = new Set(
      (
        db.prepare(`PRAGMA table_info(${table})`).all() as Array<{
          name: string;
        }>
      ).map((c) => c.name)
    );
    for (const col of additions) {
      if (!existing.has(col.name)) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN ${col.ddl}`);
      }
    }
  };

  ensureCols("users", [
    { name: "age", ddl: "age INTEGER NOT NULL DEFAULT 30" },
    {
      name: "guardian_verified",
      ddl: "guardian_verified INTEGER NOT NULL DEFAULT 0",
    },
    { name: "guardian_token", ddl: "guardian_token TEXT" },
    {
      name: "last_active_at",
      ddl: `last_active_at TEXT NOT NULL DEFAULT '${new Date().toISOString()}'`,
    },
    {
      name: "retention_days",
      ddl: "retention_days INTEGER NOT NULL DEFAULT 30",
    },
  ]);

  ensureCols("consents", [
    {
      name: "why_needed_en",
      ddl: "why_needed_en TEXT NOT NULL DEFAULT ''",
    },
    {
      name: "why_needed_kn",
      ddl: "why_needed_kn TEXT NOT NULL DEFAULT ''",
    },
    { name: "is_essential", ddl: "is_essential INTEGER NOT NULL DEFAULT 0" },
  ]);

  ensureCols("erasure_history", [
    {
      name: "residual_pii_count",
      ddl: "residual_pii_count INTEGER NOT NULL DEFAULT 0",
    },
    { name: "backup_tombstone_id", ddl: "backup_tombstone_id TEXT" },
  ]);

  ensureCols("access_logs", [
    { name: "role", ddl: "role TEXT NOT NULL DEFAULT 'system'" },
    {
      name: "endpoint",
      ddl: "endpoint TEXT NOT NULL DEFAULT '/api/middleware/access-check'",
    },
    { name: "is_honeypot", ddl: "is_honeypot INTEGER NOT NULL DEFAULT 0" },
  ]);

  ensureCols("incidents", [
    {
      name: "ai_detailed_report",
      ddl: "ai_detailed_report TEXT NOT NULL DEFAULT ''",
    },
    {
      name: "user_email_preview",
      ddl: "user_email_preview TEXT NOT NULL DEFAULT ''",
    },
    {
      name: "user_sms_preview_en",
      ddl: "user_sms_preview_en TEXT NOT NULL DEFAULT ''",
    },
    {
      name: "user_sms_preview_kn",
      ddl: "user_sms_preview_kn TEXT NOT NULL DEFAULT ''",
    },
  ]);
}

export function getSqlDb(): Database.Database {
  if (!global.__consentosV3Db) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const db = new Database(DB_PATH);
    initSchema(db);
    global.__consentosV3Db = db;
  }
  return global.__consentosV3Db;
}

export function getSystemSecurityState(): {
  db_locked: boolean;
  lock_reason: string | null;
  locked_at: string | null;
} {
  const db = getSqlDb();
  const row = db
    .prepare(
      "SELECT db_locked, lock_reason, locked_at FROM system_security WHERE id = 1"
    )
    .get() as
    | {
        db_locked: number;
        lock_reason: string | null;
        locked_at: string | null;
      }
    | undefined;
  return {
    db_locked: row?.db_locked === 1,
    lock_reason: row?.lock_reason ?? null,
    locked_at: row?.locked_at ?? null,
  };
}

export function setDatabaseLock(locked: boolean, reason: string | null): void {
  const db = getSqlDb();
  db.prepare(
    `UPDATE system_security
     SET db_locked = ?,
         lock_reason = ?,
         locked_at = ?
     WHERE id = 1`
  ).run(locked ? 1 : 0, reason, locked ? new Date().toISOString() : null);
}
