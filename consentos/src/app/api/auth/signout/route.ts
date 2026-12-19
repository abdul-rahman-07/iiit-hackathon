import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabaseConfigStatus } from "@/lib/db/supabaseClient";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const status = getSupabaseConfigStatus();
  const authHeader = req.headers.get("authorization") || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : "";

  if (!status.configured || !token) {
    return NextResponse.json({ ok: true });
  }

  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    "";
  const key =
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    "";

  if (!url || !key) {
    return NextResponse.json({ ok: true });
  }

  try {
    const client = createClient(url, key, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    await client.auth.signOut({ scope: "local" });
  } catch {
    // Clearing local session state in the client is sufficient on transient errors.
  }

  return NextResponse.json({ ok: true });
}
