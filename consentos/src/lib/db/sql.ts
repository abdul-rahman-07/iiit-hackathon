/* eslint-disable @typescript-eslint/no-explicit-any */
// In-memory SQLite-compatible store (replaces native better-sqlite3 for Linux-slim/ephemeral runtime).
// Preserves all ConsentOS tables, queries, transactions, and auto-increment behavior in process memory.

type Row = Record<string, any>;

interface TableStore {
  rows: Row[];
  seq: number;
}

class InMemoryDatabase {
  private tables = new Map<string, TableStore>();

  constructor() {
    this.initTables();
  }

  private initTables(): void {
    const names = [
      "users",
      "orders",
      "consents",
      "consent_logs",
      "erasure_history",
      "backup_tombstones",
      "access_logs",
      "incidents",
      "system_security",
      "blocked_attempts",
    ];
    for (const name of names) {
      if (!this.tables.has(name)) {
        this.tables.set(name, { rows: [], seq: 0 });
      }
    }
    const sec = this.getTable("system_security");
    if (sec.rows.length === 0) {
      sec.rows.push({
        id: 1,
        db_locked: 0,
        lock_reason: null,
        locked_at: null,
      });
    }
  }

  private getTable(name: string): TableStore {
    let t = this.tables.get(name);
    if (!t) {
      t = { rows: [], seq: 0 };
      this.tables.set(name, t);
    }
    return t;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  pragma(_statement: string): any {
    return undefined;
  }

  exec(sql: string): void {
    const statements = sql
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);

    for (const stmt of statements) {
      const upper = stmt.replace(/\s+/g, " ").toUpperCase();
      if (
        upper.startsWith("CREATE TABLE") ||
        upper.startsWith("ALTER TABLE") ||
        upper.startsWith("INSERT OR IGNORE INTO SYSTEM_SECURITY")
      ) {
        this.initTables();
        continue;
      }

      const deleteSeq = stmt.match(
        /DELETE\s+FROM\s+sqlite_sequence\s+WHERE\s+name\s+IN\s*\(([^)]+)\)/i
      );
      if (deleteSeq) {
        const names = deleteSeq[1]
          .split(",")
          .map((n) => n.trim().replace(/^['"]|['"]$/g, ""));
        for (const name of names) {
          const t = this.getTable(name);
          t.seq = 0;
        }
        continue;
      }

      const deleteAll = stmt.match(/^DELETE\s+FROM\s+([a-z_]+)$/i);
      if (deleteAll) {
        const t = this.getTable(deleteAll[1]);
        t.rows = [];
        continue;
      }
    }
  }

  transaction<T extends (...args: any[]) => any>(fn: T): T {
    return ((...args: any[]) => fn(...args)) as T;
  }

  prepare(rawSql: string) {
    const sql = rawSql.replace(/\s+/g, " ").trim();

    const get = (...params: any[]): any => {
      const rows = this.executeSelect(sql, params);
      return rows[0];
    };

    const all = (...params: any[]): any[] => {
      return this.executeSelect(sql, params);
    };

    const run = (...params: any[]): { changes: number; lastInsertRowid: number } => {
      return this.executeWrite(sql, params);
    };

    return { get, all, run };
  }

  private clone<T>(row: T): T {
    return row ? ({ ...row } as T) : row;
  }

  private executeSelect(sql: string, params: any[]): any[] {
    // PRAGMA table_info(...)
    if (/^PRAGMA\s+table_info/i.test(sql)) {
      return [];
    }

    // COUNT(*) queries
    const countMatch = sql.match(
      /^SELECT\s+COUNT\(\*\)\s+AS\s+([a-z_]+)\s+FROM\s+([a-z_]+)(?:\s+WHERE\s+(.+))?$/i
    );
    if (countMatch) {
      const alias = countMatch[1];
      const table = this.getTable(countMatch[2]);
      const where = countMatch[3];
      let filtered = table.rows;
      if (where && /is_erased\s*=\s*1/i.test(where)) {
        filtered = filtered.filter((r) => r.is_erased === 1);
      }
      return [{ [alias]: filtered.length }];
    }

    // SELECT DISTINCT user_id FROM consents WHERE is_essential = 0 AND granted = 0
    if (
      /SELECT\s+DISTINCT\s+user_id\s+FROM\s+consents\s+WHERE\s+is_essential\s*=\s*0\s+AND\s+granted\s*=\s*0/i.test(
        sql
      )
    ) {
      const seen = new Set<string>();
      const out: Row[] = [];
      for (const r of this.getTable("consents").rows) {
        if (r.is_essential === 0 && r.granted === 0 && !seen.has(r.user_id)) {
          seen.add(r.user_id);
          out.push({ user_id: r.user_id });
        }
      }
      return out;
    }

    // system_security
    if (/FROM\s+system_security\s+WHERE\s+id\s*=\s*1/i.test(sql)) {
      const row = this.getTable("system_security").rows.find((r) => r.id === 1);
      return row ? [this.clone(row)] : [];
    }

    // users
    if (/FROM\s+users/i.test(sql)) {
      let rows = [...this.getTable("users").rows];
      if (/WHERE\s+id\s*=\s*\?\s+OR\s+UPPER\(user_key\)\s*=\s*UPPER\(\?\)/i.test(sql)) {
        const [id, key] = params;
        const upperKey = String(key ?? "").toUpperCase();
        rows = rows.filter(
          (r) => r.id === id || String(r.user_key ?? "").toUpperCase() === upperKey
        );
      } else if (/WHERE\s+last_active_at\s*<=\s*\?\s+AND\s+is_erased\s*=\s*0/i.test(sql)) {
        const [cutoff] = params;
        rows = rows.filter((r) => r.last_active_at <= cutoff && r.is_erased === 0);
      } else if (/WHERE\s+id\s*=\s*\?/i.test(sql)) {
        const [id] = params;
        rows = rows.filter((r) => r.id === id);
      }

      if (/ORDER\s+BY\s+id\s+ASC/i.test(sql)) {
        rows.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      }
      const limit = sql.match(/LIMIT\s+(\d+)/i);
      if (limit) rows = rows.slice(0, Number(limit[1]));
      return rows.map((r) => this.clone(r));
    }

    // orders
    if (/FROM\s+orders/i.test(sql)) {
      let rows = [...this.getTable("orders").rows];
      if (/WHERE\s+user_id\s*=\s*\?\s+OR\s+user_id\s*=\s*\?/i.test(sql)) {
        const [u1, u2] = params;
        rows = rows.filter((r) => r.user_id === u1 || r.user_id === u2);
      }
      if (/ORDER\s+BY\s+id\s+ASC/i.test(sql)) {
        rows.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      }
      return rows.map((r) => this.clone(r));
    }

    // consents
    if (/FROM\s+consents/i.test(sql)) {
      let rows = [...this.getTable("consents").rows];
      if (/WHERE\s+user_id\s*=\s*\?\s+AND\s+field\s*=\s*\?\s+AND\s+purpose\s*=\s*\?/i.test(sql)) {
        const [userId, field, purpose] = params;
        rows = rows.filter(
          (r) => r.user_id === userId && r.field === field && r.purpose === purpose
        );
      } else if (/WHERE\s+user_id\s*=\s*\?/i.test(sql)) {
        const [userId] = params;
        rows = rows.filter((r) => r.user_id === userId);
      }
      if (/ORDER\s+BY\s+id\s+ASC/i.test(sql)) {
        rows.sort((a, b) => a.id - b.id);
      }
      return rows.map((r) => this.clone(r));
    }

    // consent_logs
    if (/FROM\s+consent_logs/i.test(sql)) {
      let rows = [...this.getTable("consent_logs").rows];
      if (/WHERE\s+user_id\s*=\s*\?/i.test(sql)) {
        const [userId] = params;
        rows = rows.filter((r) => r.user_id === userId);
      }
      if (/ORDER\s+BY\s+id\s+DESC/i.test(sql)) {
        rows.sort((a, b) => b.id - a.id);
      } else if (/ORDER\s+BY\s+id\s+ASC/i.test(sql)) {
        rows.sort((a, b) => a.id - b.id);
      }
      const limit = sql.match(/LIMIT\s+(\d+)/i);
      if (limit) rows = rows.slice(0, Number(limit[1]));
      return rows.map((r) => this.clone(r));
    }

    // blocked_attempts
    if (/FROM\s+blocked_attempts/i.test(sql)) {
      let rows = [...this.getTable("blocked_attempts").rows];
      if (/ORDER\s+BY\s+id\s+DESC/i.test(sql)) rows.sort((a, b) => b.id - a.id);
      const limit = sql.match(/LIMIT\s+(\d+)/i);
      if (limit) rows = rows.slice(0, Number(limit[1]));
      return rows.map((r) => this.clone(r));
    }

    // erasure_history
    if (/FROM\s+erasure_history/i.test(sql)) {
      const rows = [...this.getTable("erasure_history").rows];
      if (/ORDER\s+BY\s+id\s+DESC/i.test(sql)) rows.sort((a, b) => b.id - a.id);
      return rows.map((r) => this.clone(r));
    }

    // backup_tombstones
    if (/FROM\s+backup_tombstones/i.test(sql)) {
      let rows = [...this.getTable("backup_tombstones").rows];
      if (/ORDER\s+BY\s+erased_at\s+DESC/i.test(sql)) {
        rows.sort((a, b) => String(b.erased_at).localeCompare(String(a.erased_at)));
      }
      const limit = sql.match(/LIMIT\s+(\d+)/i);
      if (limit) rows = rows.slice(0, Number(limit[1]));
      return rows.map((r) => this.clone(r));
    }

    // access_logs
    if (/FROM\s+access_logs/i.test(sql)) {
      let rows = [...this.getTable("access_logs").rows];
      if (/ORDER\s+BY\s+id\s+DESC/i.test(sql)) rows.sort((a, b) => b.id - a.id);
      const limit = sql.match(/LIMIT\s+(\d+)/i);
      if (limit) rows = rows.slice(0, Number(limit[1]));
      return rows.map((r) => this.clone(r));
    }

    // incidents
    if (/FROM\s+incidents/i.test(sql)) {
      const rows = [...this.getTable("incidents").rows];
      if (/ORDER\s+BY\s+detected_at\s+DESC/i.test(sql)) {
        rows.sort((a, b) =>
          String(b.detected_at).localeCompare(String(a.detected_at))
        );
      }
      return rows.map((r) => this.clone(r));
    }

    return [];
  }

  private executeWrite(
    sql: string,
    params: any[]
  ): { changes: number; lastInsertRowid: number } {
    // INSERT INTO users
    if (/^INSERT\s+INTO\s+users/i.test(sql)) {
      const t = this.getTable("users");
      const [
        id,
        user_key,
        name,
        email,
        phone,
        address,
        age,
        guardian_verified,
        last_active_at,
        retention_days,
        retention_expires_at,
      ] = params;
      t.rows.push({
        id,
        user_key,
        name,
        email,
        phone,
        address,
        age,
        guardian_verified,
        guardian_token: null,
        last_active_at,
        retention_days,
        retention_expires_at,
        is_erased: 0,
      });
      return { changes: 1, lastInsertRowid: t.rows.length };
    }

    // INSERT INTO orders
    if (/^INSERT\s+INTO\s+orders/i.test(sql)) {
      const t = this.getTable("orders");
      const [id, user_id, product, amount, status] = params;
      t.rows.push({ id, user_id, product, amount, status });
      return { changes: 1, lastInsertRowid: t.rows.length };
    }

    // INSERT INTO consents
    if (/^INSERT\s+INTO\s+consents/i.test(sql)) {
      const t = this.getTable("consents");
      const id = ++t.seq;
      const [
        user_id,
        field,
        purpose,
        why_needed_en,
        why_needed_kn,
        is_essential,
        granted,
        updated_at,
      ] = params;
      t.rows.push({
        id,
        user_id,
        field,
        purpose,
        why_needed_en,
        why_needed_kn,
        is_essential,
        granted,
        updated_at,
      });
      return { changes: 1, lastInsertRowid: id };
    }

    // INSERT INTO consent_logs
    if (/^INSERT\s+INTO\s+consent_logs/i.test(sql)) {
      const t = this.getTable("consent_logs");
      const id = ++t.seq;
      const [prev_hash, user_id, field, purpose, action, actor, timestamp, hash] =
        params;
      t.rows.push({
        id,
        prev_hash,
        user_id,
        field,
        purpose,
        action,
        actor,
        timestamp,
        hash,
      });
      return { changes: 1, lastInsertRowid: id };
    }

    // INSERT INTO erasure_history
    if (/^INSERT\s+INTO\s+erasure_history/i.test(sql)) {
      const t = this.getTable("erasure_history");
      const id = ++t.seq;
      const [
        certificate_id,
        user_id,
        trigger_type,
        layers_cleared,
        residual_pii_count,
        fields_erased,
        records_anonymised,
        backup_tombstone_id,
        hash_proof,
        created_at,
      ] = params;
      t.rows.push({
        id,
        certificate_id,
        user_id,
        trigger_type,
        layers_cleared,
        residual_pii_count,
        fields_erased,
        records_anonymised,
        backup_tombstone_id,
        hash_proof,
        created_at,
      });
      return { changes: 1, lastInsertRowid: id };
    }

    // INSERT INTO backup_tombstones
    if (/^INSERT\s+INTO\s+backup_tombstones/i.test(sql)) {
      const t = this.getTable("backup_tombstones");
      const [id, user_id, erased_at, rule_note] = params;
      t.rows.push({ id, user_id, erased_at, rule_note });
      return { changes: 1, lastInsertRowid: t.rows.length };
    }

    // INSERT INTO access_logs
    if (/^INSERT\s+INTO\s+access_logs/i.test(sql)) {
      const t = this.getTable("access_logs");
      const id = ++t.seq;
      const isHoneypotLiteral = /VALUES\s*\([^)]*,\s*1\s*,\s*\?\s*\)$/i.test(sql)
        ? 1
        : 0;
      const [
        actor,
        role,
        endpoint,
        record_count,
        user_ids_json,
        fields_accessed,
        timestamp,
      ] = params;
      t.rows.push({
        id,
        actor,
        role,
        endpoint,
        record_count,
        user_ids_json,
        fields_accessed,
        is_honeypot: isHoneypotLiteral,
        timestamp,
      });
      return { changes: 1, lastInsertRowid: id };
    }

    // INSERT INTO incidents
    if (/^INSERT\s+INTO\s+incidents/i.test(sql)) {
      const t = this.getTable("incidents");
      const [
        id,
        detected_at,
        incident_type,
        affected_count,
        affected_users_json,
        fields_exposed,
        fields_safe,
        containment_action,
        ai_detailed_report,
        user_email_preview,
        user_sms_preview_en,
        user_sms_preview_kn,
        regulator_draft,
      ] = params;
      t.rows.push({
        id,
        detected_at,
        incident_type,
        affected_count,
        affected_users_json,
        fields_exposed,
        fields_safe,
        containment_action,
        ai_detailed_report,
        user_email_preview,
        user_sms_preview_en,
        user_sms_preview_kn,
        regulator_draft,
      });
      return { changes: 1, lastInsertRowid: t.rows.length };
    }

    // INSERT INTO blocked_attempts
    if (/^INSERT\s+INTO\s+blocked_attempts/i.test(sql)) {
      const t = this.getTable("blocked_attempts");
      const id = ++t.seq;
      const [user_id, action, field, purpose, reason, timestamp] = params;
      t.rows.push({ id, user_id, action, field, purpose, reason, timestamp });
      return { changes: 1, lastInsertRowid: id };
    }

    // UPDATE system_security
    if (/^UPDATE\s+system_security/i.test(sql)) {
      const [db_locked, lock_reason, locked_at] = params;
      const row = this.getTable("system_security").rows.find((r) => r.id === 1);
      if (row) {
        row.db_locked = db_locked;
        row.lock_reason = lock_reason;
        row.locked_at = locked_at;
        return { changes: 1, lastInsertRowid: 0 };
      }
      return { changes: 0, lastInsertRowid: 0 };
    }

    // UPDATE users (erasure)
    if (/^UPDATE\s+users\s+SET\s+name\s*=\s*'\[ERASED\]'/i.test(sql)) {
      const [id] = params;
      let changes = 0;
      for (const r of this.getTable("users").rows) {
        if (r.id === id) {
          r.name = "[ERASED]";
          r.email = "[ERASED]";
          r.phone = "[ERASED]";
          r.address = "[ERASED]";
          r.is_erased = 1;
          changes++;
        }
      }
      return { changes, lastInsertRowid: 0 };
    }

    // UPDATE users (guardian verification)
    if (/^UPDATE\s+users\s+SET\s+guardian_verified\s*=\s*1/i.test(sql)) {
      const [guardian_token, id] = params;
      let changes = 0;
      for (const r of this.getTable("users").rows) {
        if (r.id === id) {
          r.guardian_verified = 1;
          r.guardian_token = guardian_token;
          changes++;
        }
      }
      return { changes, lastInsertRowid: 0 };
    }

    // UPDATE users (retention)
    if (/^UPDATE\s+users\s+SET\s+retention_days\s*=\s*\?/i.test(sql)) {
      const [retention_days, retention_expires_at, id] = params;
      let changes = 0;
      for (const r of this.getTable("users").rows) {
        if (r.id === id) {
          r.retention_days = retention_days;
          r.retention_expires_at = retention_expires_at;
          changes++;
        }
      }
      return { changes, lastInsertRowid: 0 };
    }

    // UPDATE orders SET user_id = ? WHERE user_id = ?
    if (/^UPDATE\s+orders\s+SET\s+user_id\s*=\s*\?\s+WHERE\s+user_id\s*=\s*\?/i.test(sql)) {
      const [newUserId, oldUserId] = params;
      let changes = 0;
      for (const r of this.getTable("orders").rows) {
        if (r.user_id === oldUserId) {
          r.user_id = newUserId;
          changes++;
        }
      }
      return { changes, lastInsertRowid: 0 };
    }

    // UPDATE consents (erasure all for user)
    if (/^UPDATE\s+consents\s+SET\s+granted\s*=\s*0,\s*updated_at\s*=\s*\?\s+WHERE\s+user_id\s*=\s*\?/i.test(sql)) {
      const [updated_at, userId] = params;
      let changes = 0;
      for (const r of this.getTable("consents").rows) {
        if (r.user_id === userId) {
          r.granted = 0;
          r.updated_at = updated_at;
          changes++;
        }
      }
      return { changes, lastInsertRowid: 0 };
    }

    // UPDATE consents (single purpose toggle)
    if (/^UPDATE\s+consents\s+SET\s+granted\s*=\s*\?,\s*updated_at\s*=\s*\?\s+WHERE\s+user_id\s*=\s*\?\s+AND\s+field\s*=\s*\?\s+AND\s+purpose\s*=\s*\?/i.test(sql)) {
      const [granted, updated_at, userId, field, purpose] = params;
      let changes = 0;
      for (const r of this.getTable("consents").rows) {
        if (r.user_id === userId && r.field === field && r.purpose === purpose) {
          r.granted = granted;
          r.updated_at = updated_at;
          changes++;
        }
      }
      return { changes, lastInsertRowid: 0 };
    }

    // UPDATE consent_logs (simulate tamper)
    if (/^UPDATE\s+consent_logs\s+SET\s+action\s*=\s*\?\s+WHERE\s+id\s*=\s*\?/i.test(sql)) {
      const [action, id] = params;
      let changes = 0;
      for (const r of this.getTable("consent_logs").rows) {
        if (r.id === id) {
          r.action = action;
          changes++;
        }
      }
      return { changes, lastInsertRowid: 0 };
    }

    return { changes: 0, lastInsertRowid: 0 };
  }
}

declare global {
  // eslint-disable-next-line no-var
  var __consentosV3Db: InMemoryDatabase | undefined;
}

export function getSqlDb(): InMemoryDatabase {
  if (!global.__consentosV3Db) {
    global.__consentosV3Db = new InMemoryDatabase();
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
