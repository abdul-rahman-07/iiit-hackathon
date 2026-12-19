import { NextRequest, NextResponse } from "next/server";
import {
  ASSUMPTIONS_AND_BOUNDARIES,
  LIMITATION_TEXT,
  MANDATORY_BADGE,
} from "@/lib/constants";
import { verifyHashChain } from "@/lib/crypto/hashChain";
import {
  maskAddress,
  maskEmail,
  maskPhone,
} from "@/lib/crypto/privacyUtils";
import { getProfileByUserId } from "@/lib/db/profileStore";
import { getCacheByUserId } from "@/lib/db/sessionCache";
import { ensureSeeded } from "@/lib/db/seed";
import { getSqlDb, getSystemSecurityState } from "@/lib/db/sql";

export const dynamic = "force-dynamic";

function safeParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function GET(req: NextRequest) {
  ensureSeeded();
  const query = req.nextUrl.searchParams.get("query")?.trim() || "user_402";
  const role = req.nextUrl.searchParams.get("role") || "user"; // 'user' | 'developer' | 'regulator'
  const db = getSqlDb();
  const security = getSystemSecurityState();

  // Developer/Regulator can search by user_key; User view only matches id
  const user = (
    role === "developer" || role === "regulator"
      ? db
          .prepare(
            `SELECT * FROM users WHERE id = ? OR UPPER(user_key) = UPPER(?) LIMIT 1`
          )
          .get(query, query)
      : db.prepare(`SELECT * FROM users WHERE id = ? LIMIT 1`).get(query)
  ) as
    | {
        id: string;
        user_key: string;
        name: string;
        email: string;
        phone: string;
        address: string;
        age: number;
        guardian_verified: number;
        guardian_token: string | null;
        last_active_at: string;
        retention_days: number;
        retention_expires_at: string;
        is_erased: number;
      }
    | undefined;

  if (!user) {
    return NextResponse.json(
      { ok: false, error: `No user found matching '${query}' for role '${role}'.` },
      { status: 404 }
    );
  }

  const orders = db
    .prepare(
      "SELECT id, user_id, product, amount, status FROM orders WHERE user_id = ? OR user_id = ? ORDER BY id ASC"
    )
    .all(user.id, `ERASED_${user.id}`);

  const consents = db
    .prepare(
      `SELECT id, field, purpose, why_needed_en, why_needed_kn, is_essential, granted, updated_at
       FROM consents WHERE user_id = ? ORDER BY id ASC`
    )
    .all(user.id) as Array<{
    id: number;
    field: string;
    purpose: string;
    why_needed_en: string;
    why_needed_kn: string;
    is_essential: number;
    granted: number;
    updated_at: string;
  }>;

  const consentLogs = db
    .prepare(
      `SELECT id, prev_hash, user_id, field, purpose, action, actor, timestamp, hash
       FROM consent_logs ORDER BY id DESC LIMIT 40`
    )
    .all();

  const blockedAttempts = db
    .prepare(
      `SELECT id, user_id, action, field, purpose, reason, timestamp
       FROM blocked_attempts ORDER BY id DESC LIMIT 20`
    )
    .all();

  const rawErasure = db
    .prepare(`SELECT * FROM erasure_history ORDER BY id DESC`)
    .all() as Array<Record<string, unknown>>;

  const erasureHistory = rawErasure.map((h) => ({
    ...h,
    layers_cleared: safeParse<string[]>(String(h.layers_cleared ?? "[]"), []),
    fields_erased: safeParse<string[]>(String(h.fields_erased ?? "[]"), []),
    records_anonymised: safeParse<Record<string, unknown>>(
      String(h.records_anonymised ?? "{}"),
      {}
    ),
    badge: MANDATORY_BADGE,
    limitation_note: LIMITATION_TEXT,
  }));

  const tombstones = db
    .prepare(`SELECT * FROM backup_tombstones ORDER BY erased_at DESC`)
    .all();

  const accessLogs = db
    .prepare(`SELECT * FROM access_logs ORDER BY id DESC LIMIT 20`)
    .all();

  const rawIncidents = db
    .prepare(`SELECT * FROM incidents ORDER BY detected_at DESC`)
    .all() as Array<Record<string, unknown>>;

  const incidents = rawIncidents.map((inc) => ({
    ...inc,
    affected_users: safeParse<string[]>(
      String(inc.affected_users_json ?? "[]"),
      []
    ),
    fields_exposed: safeParse<string[]>(String(inc.fields_exposed ?? "[]"), []),
    fields_safe: safeParse<string[]>(String(inc.fields_safe ?? "[]"), []),
    regulator_draft: safeParse<Record<string, unknown>>(
      String(inc.regulator_draft ?? "{}"),
      {}
    ),
  }));

  // Strip backend-only user_key in public/user view!
  const safeUserPayload: Record<string, unknown> = {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    address: user.address,
    masked_email: maskEmail(user.email),
    masked_phone: maskPhone(user.phone),
    masked_address: maskAddress(user.address),
    age: user.age,
    is_minor: user.age < 18,
    guardian_verified: user.guardian_verified === 1,
    guardian_token: user.guardian_token,
    last_active_at: user.last_active_at,
    retention_days: user.retention_days,
    retention_expires_at: user.retention_expires_at,
    is_erased: user.is_erased === 1,
  };
  if (role === "developer" || role === "regulator") {
    safeUserPayload.user_key = user.user_key;
  }

  const chainVerification = verifyHashChain();

  const stats = {
    totalUsers: (
      db.prepare("SELECT COUNT(*) AS c FROM users").get() as { c: number }
    ).c,
    erasedUsers: (
      db
        .prepare("SELECT COUNT(*) AS c FROM users WHERE is_erased = 1")
        .get() as { c: number }
    ).c,
    totalBlockedAttempts: (
      db.prepare("SELECT COUNT(*) AS c FROM blocked_attempts").get() as {
        c: number;
      }
    ).c,
    totalIncidents: incidents.length,
    totalTombstones: tombstones.length,
    totalLogEntries: chainVerification.totalEntries,
  };

  return NextResponse.json({
    ok: true,
    role,
    badge: MANDATORY_BADGE,
    limitationText: LIMITATION_TEXT,
    assumptions: ASSUMPTIONS_AND_BOUNDARIES,
    security,
    stats,
    chainVerification,
    user: safeUserPayload,
    orders,
    layer2Profile: getProfileByUserId(user.id),
    layer3Cache: getCacheByUserId(user.id),
    consents: consents.map((c) => ({
      ...c,
      is_essential: c.is_essential === 1,
      granted: c.granted === 1,
    })),
    consentLogs,
    blockedAttempts,
    erasureHistory,
    tombstones,
    accessLogs,
    incidents,
  });
}
