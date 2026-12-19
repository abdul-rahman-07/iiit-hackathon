import { createClient, SupabaseClient } from "@supabase/supabase-js";

export interface SupabaseConfigStatus {
  configured: boolean;
  hasUrl: boolean;
  hasKey: boolean;
  missingVars: string[];
}

function readSupabaseUrl(): string {
  return (
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    ""
  );
}

function readSupabaseKey(): string {
  return (
    process.env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    ""
  );
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function getSupabaseConfigStatus(): SupabaseConfigStatus {
  const url = readSupabaseUrl();
  const key = readSupabaseKey();
  const hasUrl = Boolean(url) && isValidHttpUrl(url);
  const hasKey = Boolean(key);
  const missingVars: string[] = [];
  if (!hasUrl) missingVars.push("SUPABASE_URL");
  if (!hasKey) missingVars.push("SUPABASE_PUBLISHABLE_KEY");

  return {
    configured: hasUrl && hasKey,
    hasUrl,
    hasKey,
    missingVars,
  };
}

let cachedClient: SupabaseClient | null = null;
let cachedSignature = "";

export function getSupabaseClient(): SupabaseClient | null {
  const status = getSupabaseConfigStatus();
  if (!status.configured) return null;

  const url = readSupabaseUrl();
  const key = readSupabaseKey();
  const signature = `${url}|${key}`;

  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    cachedSignature = signature;
  }

  return cachedClient;
}
