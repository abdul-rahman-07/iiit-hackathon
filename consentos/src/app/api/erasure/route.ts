import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db/seed";
import { getSystemSecurityState } from "@/lib/db/sql";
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
    const body = (await req.json().catch(() => ({}))) as { userId?: string };
    const userId = body.userId?.trim() || "user_402";
    const certificate = runThreeLayerErasure(userId, "ON_DEMAND");
    return NextResponse.json({ ok: true, certificate });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Erasure failed" },
      { status: 500 }
    );
  }
}
