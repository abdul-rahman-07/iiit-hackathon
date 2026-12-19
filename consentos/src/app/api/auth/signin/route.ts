import { NextResponse } from "next/server";
import {
  getSupabaseClient,
  getSupabaseConfigStatus,
} from "@/lib/db/supabaseClient";

export const dynamic = "force-dynamic";

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export async function POST(req: Request) {
  const status = getSupabaseConfigStatus();
  if (!status.configured) {
    return NextResponse.json(
      {
        ok: false,
        error: `Supabase is not configured. Add ${status.missingVars.join(" and ")} in Secrets.`,
      },
      { status: 503 }
    );
  }

  let email = "";
  let password = "";
  try {
    const body = (await req.json()) as {
      email?: unknown;
      password?: unknown;
    };
    email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    password = typeof body?.password === "string" ? body.password : "";
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request body." },
      { status: 400 }
    );
  }

  if (!isValidEmail(email) || password.length < 1 || password.length > 1024) {
    return NextResponse.json(
      { ok: false, error: "Enter a valid email and password." },
      { status: 400 }
    );
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, error: "Authentication service unavailable." },
      { status: 503 }
    );
  }

  try {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user || !data.session) {
      return NextResponse.json(
        {
          ok: false,
          error: error?.message || "Invalid email or password.",
        },
        { status: 401 }
      );
    }

    return NextResponse.json({
      ok: true,
      user: {
        id: data.user.id,
        email: data.user.email ?? email,
      },
      accessToken: data.session.access_token,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Unable to sign in right now. Please try again." },
      { status: 502 }
    );
  }
}
