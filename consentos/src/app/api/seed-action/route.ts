import { NextRequest, NextResponse } from "next/server";
import { CONSENT_PAIRS } from "@/lib/constants";
import { maskEmail, maskPhone } from "@/lib/crypto/privacyUtils";
import { getProfileByUserId } from "@/lib/db/profileStore";
import { ensureSeeded } from "@/lib/db/seed";
import { getSqlDb, getSystemSecurityState } from "@/lib/db/sql";
import { evaluateConsentGate } from "@/lib/middleware/consentGate";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  ensureSeeded();

  try {
    const body = (await req.json()) as {
      userId?: string;
      actionKey?: string;
    };

    const security = getSystemSecurityState();
    if (security.db_locked) {
      return NextResponse.json(
        {
          ok: false,
          status: 423,
          badge: "423 LOCKED — Database Sealed Due to Honeypot Tripwire",
          reason:
            "Real database is sealed due to honeypot intrusion. Unlock via Regulator 2FA.",
          timestamp: new Date().toISOString(),
        },
        { status: 423 }
      );
    }

    const userId = body.userId?.trim() || "user_402";
    const pair = CONSENT_PAIRS.find((p) => p.seedActionKey === body.actionKey);

    if (!pair) {
      return NextResponse.json(
        { ok: false, error: `Unknown actionKey '${body.actionKey}'.` },
        { status: 400 }
      );
    }

    const decision = evaluateConsentGate(
      userId,
      pair.field,
      pair.purpose,
      pair.actionButtonEn
    );

    if (!decision.allowed) {
      return NextResponse.json(
        {
          ok: false,
          status: decision.status,
          badge:
            decision.status === 423
              ? "423 LOCKED — Database Sealed Due to Honeypot Tripwire"
              : "403 BLOCKED BY CONSENTOS",
          userId,
          actionKey: pair.seedActionKey,
          actionLabel: pair.actionButtonEn,
          field: pair.field,
          purpose: pair.purpose,
          reason: decision.reason,
          timestamp: new Date().toISOString(),
        },
        { status: decision.status }
      );
    }

    const db = getSqlDb();
    const user = db
      .prepare("SELECT email, phone FROM users WHERE id = ?")
      .get(userId) as { email: string; phone: string } | undefined;
    const profile = getProfileByUserId(userId);

    const detailMap: Record<string, string> = {
      order_email: `Order invoice email sent to ${maskEmail(user?.email ?? "")} (ORD-402-102).`,
      promo_email: `Promotional sale alert sent to ${maskEmail(user?.email ?? "")}.`,
      delivery_call: `Courier delivery call initiated to ${maskPhone(user?.phone ?? "")}.`,
      location_trends: `Style trends fetched from Layer 2 (${profile?.location_history?.[0] ?? "Bengaluru"}).`,
      third_party_share: `Shared masked profile bundle with 3rd-party partner ad app.`,
    };

    return NextResponse.json({
      ok: true,
      status: 200,
      badge: "200 OK — Action Executed",
      userId,
      actionKey: pair.seedActionKey,
      field: pair.field,
      purpose: pair.purpose,
      message: detailMap[pair.seedActionKey],
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Action failed" },
      { status: 500 }
    );
  }
}
