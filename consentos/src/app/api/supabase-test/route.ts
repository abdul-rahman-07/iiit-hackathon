import { NextResponse } from "next/server";
import {
  getSupabaseClient,
  getSupabaseConfigStatus,
} from "@/lib/db/supabaseClient";

export const dynamic = "force-dynamic";

const TABLE_NAME = "connection-test";

async function listConnectionRows() {
  const supabase = getSupabaseClient();
  if (!supabase) {
    return {
      rows: [] as Array<Record<string, unknown>>,
      error: "Supabase environment variables are not configured.",
    };
  }

  // Try ordering by created_at first; fall back cleanly if that column doesn't exist.
  const ordered = await supabase
    .from(TABLE_NAME)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(25);

  if (!ordered.error) {
    return {
      rows: (ordered.data ?? []) as Array<Record<string, unknown>>,
      error: null,
    };
  }

  const fallback = await supabase.from(TABLE_NAME).select("*").limit(25);
  if (fallback.error) {
    return {
      rows: [] as Array<Record<string, unknown>>,
      error: fallback.error.message,
    };
  }

  return {
    rows: (fallback.data ?? []) as Array<Record<string, unknown>>,
    error: null,
  };
}

export async function GET() {
  const status = getSupabaseConfigStatus();
  if (!status.configured) {
    return NextResponse.json({
      ok: true,
      configured: false,
      missingVars: status.missingVars,
      table: TABLE_NAME,
      rows: [],
      message: `Add ${status.missingVars.join(" and ")} in Secrets to enable live Supabase queries.`,
    });
  }

  try {
    const result = await listConnectionRows();
    if (result.error) {
      return NextResponse.json(
        {
          ok: false,
          configured: true,
          table: TABLE_NAME,
          rows: [],
          error: result.error,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      configured: true,
      table: TABLE_NAME,
      rows: result.rows,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        table: TABLE_NAME,
        rows: [],
        error:
          err instanceof Error
            ? err.message
            : "Unable to query Supabase right now.",
      },
      { status: 502 }
    );
  }
}

export async function POST(req: Request) {
  const status = getSupabaseConfigStatus();
  if (!status.configured) {
    return NextResponse.json(
      {
        ok: false,
        configured: false,
        missingVars: status.missingVars,
        table: TABLE_NAME,
        rows: [],
        error: `Missing Supabase Secrets: ${status.missingVars.join(", ")}.`,
      },
      { status: 503 }
    );
  }

  const supabase = getSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { ok: false, configured: false, error: "Supabase client unavailable." },
      { status: 503 }
    );
  }

  try {
    // Parse optional short note safely without trusting arbitrary keys/shapes.
    let note: string | null = null;
    try {
      const body = (await req.json()) as { note?: unknown };
      if (typeof body?.note === "string") {
        const trimmed = body.note.trim().slice(0, 120);
        if (trimmed) note = trimmed;
      }
    } catch {
      // Empty body is valid for default connection check insert.
    }

    const payload: Record<string, string> = note ? { note } : {};
    let insertResult = await supabase
      .from(TABLE_NAME)
      .insert(payload)
      .select()
      .limit(1);

    // If the table doesn't have a `note` column, retry with an empty default row.
    if (
      insertResult.error &&
      note &&
      /column|schema cache/i.test(insertResult.error.message)
    ) {
      insertResult = await supabase
        .from(TABLE_NAME)
        .insert({})
        .select()
        .limit(1);
    }

    if (insertResult.error) {
      return NextResponse.json(
        {
          ok: false,
          configured: true,
          table: TABLE_NAME,
          rows: [],
          error: insertResult.error.message,
        },
        { status: 502 }
      );
    }

    const listResult = await listConnectionRows();
    return NextResponse.json({
      ok: true,
      configured: true,
      table: TABLE_NAME,
      inserted: insertResult.data?.[0] ?? null,
      rows: listResult.rows,
      listError: listResult.error,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        configured: true,
        table: TABLE_NAME,
        rows: [],
        error:
          err instanceof Error
            ? err.message
            : "Failed to insert test row into Supabase.",
      },
      { status: 502 }
    );
  }
}
