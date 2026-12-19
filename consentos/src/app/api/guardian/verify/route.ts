import { NextRequest, NextResponse } from "next/server";
import { MANDATORY_BADGE, SANDBOX_OAUTH_TOKEN } from "@/lib/constants";
import { appendConsentLog, verifyHashChain } from "@/lib/crypto/hashChain";
import { ensureSeeded } from "@/lib/db/seed";
import { getSqlDb } from "@/lib/db/sql";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  ensureSeeded();
  try {
    const body = (await req.json().catch(() => ({}))) as { userId?: string };
    const userId = body.userId?.trim() || "user_405";
    const db = getSqlDb();

    const user = db
      .prepare("SELECT id, is_erased FROM users WHERE id = ?")
      .get(userId) as { id: string; is_erased: number } | undefined;

    if (!user) {
      return NextResponse.json(
        { ok: false, error: `User not found: ${userId}` },
        { status: 404 }
      );
    }

    const timestamp = new Date().toISOString();
    db.prepare(
      `UPDATE users SET guardian_verified = 1, guardian_token = ? WHERE id = ?`
    ).run(SANDBOX_OAUTH_TOKEN, userId);

    const logEntry = appendConsentLog(
      userId,
      "guardian",
      "digilocker_sandbox_oauth",
      "GOVT_OAUTH_VERIFIED",
      "digilocker_sandbox_oauth",
      timestamp
    );

    return NextResponse.json({
      ok: true,
      badge: MANDATORY_BADGE,
      userId,
      guardian_verified: true,
      oauth_token: SANDBOX_OAUTH_TOKEN,
      action: "GOVT_OAUTH_VERIFIED",
      logEntry,
      chainVerification: verifyHashChain(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "OAuth failed" },
      { status: 500 }
    );
  }
}
