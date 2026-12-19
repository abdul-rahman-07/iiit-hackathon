import { NextRequest, NextResponse } from "next/server";
import { appendConsentLog } from "@/lib/crypto/hashChain";
import { ensureSeeded } from "@/lib/db/seed";
import { getSqlDb, setDatabaseLock } from "@/lib/db/sql";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  ensureSeeded();
  const db = getSqlDb();
  const timestamp = new Date().toISOString();
  const attackerIp =
    req.headers.get("x-forwarded-for") || "198.51.100.42 (simulated)";
  const attackerToken =
    req.headers.get("authorization") || "Bearer sk_stolen_dump_token";

  const reason = `HONEYPOT_TRIPWIRE: Attacker (${attackerIp}) called fake endpoint /api/v1/internal/users-dump-fake`;

  db.prepare(
    `INSERT INTO access_logs (actor, role, endpoint, record_count, user_ids_json, fields_accessed, is_honeypot, timestamp)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?)`
  ).run(
    `ATTACKER ${attackerIp}`,
    "unauthorized",
    "/api/v1/internal/users-dump-fake",
    0,
    JSON.stringify([]),
    `DECOY_TRAP (${attackerToken})`,
    timestamp
  );

  setDatabaseLock(true, reason);

  const logEntry = appendConsentLog(
    "SYSTEM",
    "database",
    "honeypot_tripwire",
    "HONEYPOT_DB_LOCKED",
    "honeypot_sentinel",
    timestamp
  );

  return NextResponse.json(
    {
      ok: false,
      status: 423,
      badge: "423 LOCKED — Database Sealed Due to Honeypot Tripwire",
      alert: "IMMEDIATE API INTRUSION ALERT",
      attackerIp,
      endpoint: "/api/v1/internal/users-dump-fake",
      db_locked: true,
      logEntry,
      message:
        "Decoy endpoint tripped! Real database is now LOCKED against all queries and exports until unlocked via Regulator 2FA (sandbox OTP: 123456).",
    },
    { status: 423 }
  );
}
