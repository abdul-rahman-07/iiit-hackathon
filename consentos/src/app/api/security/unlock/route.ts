import { NextRequest, NextResponse } from "next/server";
import { SANDBOX_OTP_CODE } from "@/lib/constants";
import { appendConsentLog } from "@/lib/crypto/hashChain";
import { ensureSeeded } from "@/lib/db/seed";
import { getSystemSecurityState, setDatabaseLock } from "@/lib/db/sql";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  ensureSeeded();
  const body = (await req.json().catch(() => ({}))) as {
    otp?: string;
    role?: string;
  };

  if (body.role !== "regulator") {
    return NextResponse.json(
      { ok: false, error: "Only Regulator role can unlock a sealed database." },
      { status: 403 }
    );
  }

  if (body.otp?.trim() !== SANDBOX_OTP_CODE) {
    return NextResponse.json(
      {
        ok: false,
        error: `Invalid 2FA OTP. Use sandbox code ${SANDBOX_OTP_CODE}.`,
      },
      { status: 401 }
    );
  }

  setDatabaseLock(false, null);
  const logEntry = appendConsentLog(
    "SYSTEM",
    "database",
    "regulator_unlock",
    "DB_UNLOCKED_BY_REGULATOR",
    "regulator_2fa_verified"
  );

  return NextResponse.json({
    ok: true,
    security: getSystemSecurityState(),
    logEntry,
    message: "Database unlocked via Regulator 2FA verification.",
  });
}
