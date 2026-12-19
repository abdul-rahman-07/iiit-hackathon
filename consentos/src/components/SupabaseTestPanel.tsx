"use client";

import { useCallback, useEffect, useState } from "react";
import { Database, RefreshCw } from "lucide-react";

interface SupabaseTestResponse {
  ok: boolean;
  configured: boolean;
  missingVars?: string[];
  table?: string;
  rows?: Array<Record<string, unknown>>;
  message?: string;
  error?: string;
  inserted?: Record<string, unknown> | null;
}

export function SupabaseTestPanel() {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [missingVars, setMissingVars] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<"ok" | "warn" | "err">("ok");
  const [busy, setBusy] = useState<"load" | "test" | null>(null);

  const loadRows = useCallback(async () => {
    setBusy("load");
    try {
      const res = await fetch("/api/supabase-test", { cache: "no-store" });
      const data = (await res.json()) as SupabaseTestResponse;
      setConfigured(Boolean(data.configured));
      setMissingVars(data.missingVars ?? []);
      setRows(Array.isArray(data.rows) ? data.rows : []);
      if (!data.configured) {
        setStatusTone("warn");
        setStatusText(
          data.message ||
            "Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in Secrets to run live queries."
        );
      } else if (!res.ok || data.error) {
        setStatusTone("err");
        setStatusText(data.error || "Unable to read from connection-test.");
      } else {
        setStatusText(null);
      }
    } catch {
      setStatusTone("err");
      setStatusText("Could not reach the Supabase test endpoint.");
    } finally {
      setBusy(null);
    }
  }, []);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  const handleTestInsert = async () => {
    setBusy("test");
    try {
      const res = await fetch("/api/supabase-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: "ConsentOS connection check" }),
      });
      const data = (await res.json()) as SupabaseTestResponse;
      setConfigured(Boolean(data.configured));
      setMissingVars(data.missingVars ?? []);
      if (Array.isArray(data.rows)) setRows(data.rows);

      if (!res.ok || !data.ok) {
        setStatusTone(data.configured ? "err" : "warn");
        setStatusText(
          data.error || "Insert into connection-test failed."
        );
      } else {
        setStatusTone("ok");
        setStatusText(
          `Inserted row into connection-test. Total rows shown: ${data.rows?.length ?? 0}.`
        );
      }
    } catch {
      setStatusTone("err");
      setStatusText("Network error while testing Supabase connection.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Database className="w-4 h-4 text-emerald-400" />
            Supabase Connection Test
          </div>
          <p className="text-xs text-slate-400">
            Reads Secrets on the server and inserts/lists rows in{" "}
            <span className="font-mono text-slate-300">connection-test</span>.
            {configured === true && (
              <span className="ml-2 text-emerald-400">Configured</span>
            )}
            {configured === false && (
              <span className="ml-2 text-amber-400">
                Missing: {missingVars.join(", ")}
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadRows()}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${busy === "load" ? "animate-spin" : ""}`}
            />
            Refresh Rows
          </button>
          <button
            type="button"
            onClick={() => void handleTestInsert()}
            disabled={busy !== null}
            className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
          >
            {busy === "test" ? "Testing..." : "Test Supabase"}
          </button>
        </div>
      </div>

      {statusText && (
        <div
          className={`rounded-lg px-3.5 py-2.5 text-xs border ${
            statusTone === "ok"
              ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-200"
              : statusTone === "warn"
              ? "bg-amber-500/10 border-amber-500/40 text-amber-200"
              : "bg-rose-500/15 border-rose-500/40 text-rose-200"
          }`}
        >
          {statusText}
        </div>
      )}

      {rows.length > 0 ? (
        <div className="rounded-lg border border-slate-800 bg-slate-950 overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="text-slate-400 border-b border-slate-800">
              <tr>
                <th className="py-2 px-3 font-medium">Row</th>
                <th className="py-2 px-3 font-medium">Data</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {rows.map((row, idx) => (
                <tr key={String(row.id ?? idx)} className="text-slate-300">
                  <td className="py-2 px-3 tabular-nums text-slate-500 align-top whitespace-nowrap">
                    {row.id !== undefined ? String(row.id) : `#${idx + 1}`}
                  </td>
                  <td className="py-2 px-3 break-all">
                    {JSON.stringify(row)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-xs text-slate-500">
          {configured === true
            ? "No rows found in connection-test yet. Click Test Supabase to insert one."
            : "Rows from connection-test will appear here once Secrets are configured."}
        </div>
      )}
    </div>
  );
}
