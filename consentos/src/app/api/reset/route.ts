import { NextResponse } from "next/server";
import { resetAndSeed } from "@/lib/db/seed";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const summary = resetAndSeed();
    return NextResponse.json({
      ok: true,
      message:
        "Reset Layer 1 (SQLite) and Layer 2 (profile_store.json) with 120 synthetic users including user_402 (Sunita).",
      summary,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Reset failed",
      },
      { status: 500 }
    );
  }
}
