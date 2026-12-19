import { NextRequest, NextResponse } from "next/server";
import { MANDATORY_BADGE } from "@/lib/constants";
import { appendConsentLog } from "@/lib/crypto/hashChain";
import { ensureSeeded } from "@/lib/db/seed";
import { getSqlDb, getSystemSecurityState } from "@/lib/db/sql";
import { runThreeLayerErasure } from "@/lib/middleware/erasureEngine";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  ensureSeeded();
  if (getSystemSecurityState().db_locked) {
    return NextResponse.json(
      { ok: false, error: "423 LOCKED — Database sealed by honeypot tripwire." },
      { status: 423 }
    );
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      userId?: string;
      mode?: "update" | "simulate_expiry";
      retentionDays?: 7 | 30 | 90;
    };

    const userId = body.userId?.trim() || "user_402";
    const db = getSqlDb();
    const user = db
      .prepare("SELECT id, name, retention_days, retention_expires_at FROM users WHERE id = ?")
      .get(userId) as
      | {
          id: string;
          name: string;
          retention_days: number;
          retention_expires_at: string;
        }
      | undefined;

    if (!user) {
      return NextResponse.json(
        { ok: false, error: `User not found: ${userId}` },
        { status: 404 }
      );
    }

    if (body.mode === "update") {
      const days = [7, 30, 90].includes(Number(body.retentionDays))
        ? Number(body.retentionDays)
        : 30;
      const expiresAt = new Date(Date.now() + days * 86400_000).toISOString();
      db.prepare(
        "UPDATE users SET retention_days = ?, retention_expires_at = ? WHERE id = ?"
      ).run(days, expiresAt, userId);

      appendConsentLog(
        userId,
        "retention_days",
        `${days}_days`,
        "RETENTION_UPDATED",
        "user_dashboard"
      );

      return NextResponse.json({
        ok: true,
        retention_days: days,
        retention_expires_at: expiresAt,
      });
    }

    const simulatedClock = new Date(
      Date.now() + (user.retention_days || 30) * 86400_000
    ).toISOString();

    const advanceNotice = {
      badge: MANDATORY_BADGE,
      user_id: user.id,
      notice_title_en: `Advance Retention Expiry Notice (${user.retention_days}-Day Policy)`,
      notice_title_kn: `ಮುಂಗಡ ಡೇಟಾ ಅಳಿಸುವಿಕೆ ಸೂಚನೆ (${user.retention_days} ದಿನಗಳ ನೀತಿ)`,
      notice_body_en: `Hi ${user.name} (${user.id}), your ${user.retention_days}-day retention period has expired (simulated clock: ${simulatedClock.slice(0, 10)}). Full 3-layer erasure executed with backup tombstone registered.`,
      notice_body_kn: `ನಮಸ್ಕಾರ ${user.name} (${user.id}), ನಿಮ್ಮ ${user.retention_days} ದಿನಗಳ ಡೇಟಾ ಸಂಗ್ರಹಣಾ ಅವಧಿ ಮುಗಿದಿದೆ. ಎಲ್ಲಾ 3 ಹಂತಗಳ ಡೇಟಾ ಅಳಿಸಲಾಗಿದೆ.`,
      simulated_clock: simulatedClock,
    };

    const certificate = runThreeLayerErasure(userId, "RETENTION_EXPIRY");

    return NextResponse.json({
      ok: true,
      advanceNotice,
      certificate,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}
