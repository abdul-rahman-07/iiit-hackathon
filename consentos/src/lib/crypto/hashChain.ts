import crypto from "crypto";
import { GENESIS_HASH } from "@/lib/constants";
import { getSqlDb } from "@/lib/db/sql";

export type ConsentLogAction =
  | "GRANTED"
  | "WITHDRAWN"
  | "ERASED_AUTO_WITHDRAW"
  | "GOVT_OAUTH_VERIFIED"
  | "HONEYPOT_DB_LOCKED"
  | "DB_UNLOCKED_BY_REGULATOR"
  | "DATA_MINIMIZED"
  | "RETENTION_UPDATED";

export interface ConsentLogRow {
  id: number;
  prev_hash: string;
  user_id: string;
  field: string;
  purpose: string;
  action: string;
  actor: string;
  timestamp: string;
  hash: string;
}

export interface ChainVerifyResult {
  valid: boolean;
  totalEntries: number;
  brokenAtId: number | null;
  reason?: string;
}

export function computeLogHash(
  prevHash: string,
  userId: string,
  field: string,
  purpose: string,
  action: string,
  actor: string,
  timestamp: string
): string {
  return crypto
    .createHash("sha256")
    .update(`${prevHash}${userId}${field}${purpose}${action}${actor}${timestamp}`)
    .digest("hex");
}

export function appendConsentLog(
  userId: string,
  field: string,
  purpose: string,
  action: ConsentLogAction,
  actor = "user_dashboard",
  timestampOverride?: string
): ConsentLogRow {
  const db = getSqlDb();
  const timestamp = timestampOverride ?? new Date().toISOString();

  const tx = db.transaction((): ConsentLogRow => {
    const latest = db
      .prepare("SELECT hash FROM consent_logs ORDER BY id DESC LIMIT 1")
      .get() as { hash: string } | undefined;

    const prevHash = latest ? latest.hash : GENESIS_HASH;
    const hash = computeLogHash(
      prevHash,
      userId,
      field,
      purpose,
      action,
      actor,
      timestamp
    );

    const res = db
      .prepare(
        `INSERT INTO consent_logs (prev_hash, user_id, field, purpose, action, actor, timestamp, hash)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(prevHash, userId, field, purpose, action, actor, timestamp, hash);

    return {
      id: Number(res.lastInsertRowid),
      prev_hash: prevHash,
      user_id: userId,
      field,
      purpose,
      action,
      actor,
      timestamp,
      hash,
    };
  });

  return tx();
}

export function verifyHashChain(): ChainVerifyResult {
  const db = getSqlDb();
  const rows = db
    .prepare(
      `SELECT id, prev_hash, user_id, field, purpose, action, actor, timestamp, hash
       FROM consent_logs
       ORDER BY id ASC`
    )
    .all() as ConsentLogRow[];

  if (rows.length === 0) {
    return { valid: true, totalEntries: 0, brokenAtId: null };
  }

  let expectedPrev = GENESIS_HASH;

  for (const row of rows) {
    if (row.prev_hash !== expectedPrev) {
      return {
        valid: false,
        totalEntries: rows.length,
        brokenAtId: row.id,
        reason: `Broken prev_hash link at row #${row.id}.`,
      };
    }

    const recomputed = computeLogHash(
      row.prev_hash,
      row.user_id,
      row.field,
      row.purpose,
      row.action,
      row.actor || "system",
      row.timestamp
    );

    if (recomputed !== row.hash) {
      return {
        valid: false,
        totalEntries: rows.length,
        brokenAtId: row.id,
        reason: `SHA-256 mismatch at row #${row.id} (${row.user_id} ${row.field}/${row.purpose}). Record altered after signing.`,
      };
    }

    expectedPrev = row.hash;
  }

  return { valid: true, totalEntries: rows.length, brokenAtId: null };
}

export function simulateTamper(userId = "user_402"): {
  tamperedRowId: number;
  oldAction: string;
  newAction: string;
} {
  const db = getSqlDb();
  const row = db
    .prepare(
      `SELECT id, action FROM consent_logs
       WHERE user_id = ?
       ORDER BY id DESC LIMIT 1`
    )
    .get(userId) as { id: number; action: string } | undefined;

  const fallback =
    row ??
    (db
      .prepare("SELECT id, action FROM consent_logs ORDER BY id DESC LIMIT 1")
      .get() as { id: number; action: string } | undefined);

  if (!fallback) throw new Error("No consent_logs rows available to tamper.");

  const newAction = fallback.action === "GRANTED" ? "WITHDRAWN" : "GRANTED";
  db.prepare("UPDATE consent_logs SET action = ? WHERE id = ?").run(
    newAction,
    fallback.id
  );

  return {
    tamperedRowId: fallback.id,
    oldAction: fallback.action,
    newAction,
  };
}
