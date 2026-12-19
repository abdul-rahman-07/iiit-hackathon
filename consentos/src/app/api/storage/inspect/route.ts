import { NextRequest, NextResponse } from "next/server";
import { SANDBOX_OTP_CODE } from "@/lib/constants";
import { getProfileByUserId } from "@/lib/db/profileStore";
import { getCacheByUserId } from "@/lib/db/sessionCache";
import { ensureSeeded } from "@/lib/db/seed";
import { getSqlDb, getSystemSecurityState } from "@/lib/db/sql";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  ensureSeeded();
  const role = req.nextUrl.searchParams.get("role") || "user";
  const otp = req.nextUrl.searchParams.get("otp") || "";
  const userId = req.nextUrl.searchParams.get("userId")?.trim() || "user_402";

  if (role !== "regulator") {
    return NextResponse.json(
      {
        ok: false,
        error: "Regulator Access Only: Switch to Regulator Role and complete 2FA.",
      },
      { status: 403 }
    );
  }

  if (otp !== SANDBOX_OTP_CODE) {
    return NextResponse.json(
      {
        ok: false,
        error: `2FA Required: Enter sandbox OTP ${SANDBOX_OTP_CODE} to inspect raw database tables.`,
      },
      { status: 401 }
    );
  }

  const security = getSystemSecurityState();
  const db = getSqlDb();

  const userRow = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(userId) ?? null;
  const orderRows = db
    .prepare("SELECT * FROM orders WHERE user_id = ? OR user_id = ?")
    .all(userId, `ERASED_${userId}`);
  const consentRows = db
    .prepare("SELECT * FROM consents WHERE user_id = ?")
    .all(userId);
  const tombstones = db
    .prepare("SELECT * FROM backup_tombstones ORDER BY erased_at DESC LIMIT 10")
    .all();

  return NextResponse.json({
    ok: true,
    userId,
    security,
    inspectedAt: new Date().toISOString(),
    layer1_sql: {
      storage_file: "data/consentos.db",
      users: userRow,
      orders: orderRows,
      consents: consentRows,
      backup_tombstones: tombstones,
    },
    layer2_profile_store: {
      storage_file: "data/profile_store.json",
      profile: getProfileByUserId(userId),
    },
    layer3_session_cache: {
      storage_file: "data/session_cache.json",
      cache: getCacheByUserId(userId),
    },
  });
}
