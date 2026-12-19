import { NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db/seed";
import { getSystemSecurityState } from "@/lib/db/sql";
import { runDataMinimization } from "@/lib/middleware/erasureEngine";

export const dynamic = "force-dynamic";

export async function POST() {
  ensureSeeded();
  if (getSystemSecurityState().db_locked) {
    return NextResponse.json(
      { ok: false, error: "423 LOCKED — Database sealed by honeypot tripwire." },
      { status: 423 }
    );
  }
  const result = runDataMinimization();
  return NextResponse.json({ ok: true, ...result });
}
