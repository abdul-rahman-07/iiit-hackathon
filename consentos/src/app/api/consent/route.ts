import { NextRequest, NextResponse } from "next/server";
import { CONSENT_PAIRS } from "@/lib/constants";
import { appendConsentLog, verifyHashChain } from "@/lib/crypto/hashChain";
import { ensureSeeded } from "@/lib/db/seed";
import { getSqlDb, getSystemSecurityState } from "@/lib/db/sql";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  ensureSeeded();
  if (getSystemSecurityState().db_locked) {
    return NextResponse.json(
      {
        ok: false,
        error: "423 LOCKED — Database Sealed Due to Honeypot Tripwire.",
      },
      { status: 423 }
    );
  }

  try {
    const body = (await req.json()) as {
      userId?: string;
      field?: string;
      purpose?: string;
      granted?: boolean;
      actor?: string;
    };

    const userId = body.userId?.trim() || "user_402";
    const field = body.field?.trim();
    const purpose = body.purpose?.trim();
    const granted = Boolean(body.granted);
    const actor = body.actor?.trim() || "user_dashboard";

    const validPair = CONSENT_PAIRS.some(
      (p) => p.field === field && p.purpose === purpose
    );
    if (!field || !purpose || !validPair) {
      return NextResponse.json(
        { ok: false, error: `Invalid consent pair: ${field}/${purpose}` },
        { status: 400 }
      );
    }

    const db = getSqlDb();
    const user = db
      .prepare("SELECT id, age, is_erased, guardian_verified FROM users WHERE id = ?")
      .get(userId) as
      | {
          id: string;
          age: number;
          is_erased: number;
          guardian_verified: number;
        }
      | undefined;

    if (!user) {
      return NextResponse.json(
        { ok: false, error: `User not found: ${userId}` },
        { status: 404 }
      );
    }

    if (user.age < 18 && user.guardian_verified !== 1) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "Minor Protection Active (Under 18): Complete DigiLocker Sandbox OAuth before modifying consent.",
        },
        { status: 403 }
      );
    }

    if (user.is_erased === 1 && granted) {
      return NextResponse.json(
        {
          ok: false,
          error: "Cannot grant consent for an erased user. Reset seed data first.",
        },
        { status: 409 }
      );
    }

    const timestamp = new Date().toISOString();
    db.prepare(
      `UPDATE consents SET granted = ?, updated_at = ?
       WHERE user_id = ? AND field = ? AND purpose = ?`
    ).run(granted ? 1 : 0, timestamp, userId, field, purpose);

    const action = granted ? "GRANTED" : "WITHDRAWN";
    const logEntry = appendConsentLog(
      userId,
      field,
      purpose,
      action,
      actor,
      timestamp
    );

    return NextResponse.json({
      ok: true,
      userId,
      field,
      purpose,
      granted,
      action,
      logEntry,
      chainVerification: verifyHashChain(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}
