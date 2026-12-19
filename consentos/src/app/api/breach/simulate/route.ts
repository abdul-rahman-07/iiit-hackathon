import { NextRequest, NextResponse } from "next/server";
import { ensureSeeded } from "@/lib/db/seed";
import { getSystemSecurityState } from "@/lib/db/sql";
import { runBulkBreachSimulation } from "@/lib/middleware/breachEngine";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  ensureSeeded();
  if (getSystemSecurityState().db_locked) {
    return NextResponse.json(
      {
        ok: false,
        status: 423,
        error: "423 LOCKED — Database Sealed Due to Honeypot Tripwire.",
      },
      { status: 423 }
    );
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { actor?: string };
    const result = await runBulkBreachSimulation(
      body.actor?.trim() || "ext_marketing_sync"
    );
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed" },
      { status: 500 }
    );
  }
}
