import { NextRequest, NextResponse } from "next/server";
import { simulateTamper, verifyHashChain } from "@/lib/crypto/hashChain";
import { ensureSeeded } from "@/lib/db/seed";

export const dynamic = "force-dynamic";

export async function GET() {
  ensureSeeded();
  const result = verifyHashChain();
  return NextResponse.json({
    ok: true,
    ...result,
    verifiedAt: new Date().toISOString(),
  });
}

export async function POST(req: NextRequest) {
  ensureSeeded();
  try {
    let userId = "user_402";
    try {
      const body = (await req.json()) as { userId?: string };
      if (body?.userId) userId = body.userId.trim();
    } catch {
      // default user_402
    }

    const tampered = simulateTamper(userId);
    const verification = verifyHashChain();

    return NextResponse.json({
      ok: true,
      tampered,
      verification,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Failed to simulate tamper",
      },
      { status: 500 }
    );
  }
}
