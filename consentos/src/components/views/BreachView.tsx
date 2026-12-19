"use client";

import { DRAFT_WATERMARK } from "@/lib/constants";
import { AppState } from "../types";

interface BreachViewProps {
  state: AppState;
  busy: string | null;
  onHoneypotTrip: () => void;
  onSimulateBreach: () => void;
}

export function BreachView({
  state,
  busy,
  onHoneypotTrip,
  onSimulateBreach,
}: BreachViewProps) {
  return (
    <div className="space-y-6">
      {/* Simulation Triggers */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-xl">
          <h3 className="text-base font-semibold text-white">
            Honeypot Tripwire &amp; Scoped Breach Analyzer
          </h3>
          <p className="text-sm text-slate-400">
            The decoy endpoint seals the database with HTTP 423. The breach analyzer receives only anonymized counts and field names, never raw PII.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onHoneypotTrip}
            disabled={busy !== null}
            className="px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
          >
            Simulate Fake API Attack
          </button>
          <button
            type="button"
            onClick={onSimulateBreach}
            disabled={busy !== null}
            className="px-4 py-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-sm font-semibold transition-colors whitespace-nowrap disabled:opacity-50"
          >
            Simulate Bulk Leak (120 Users)
          </button>
        </div>
      </div>

      {/* Incident Reports */}
      <div className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-200">
          Flagged Incidents ({state.incidents.length})
        </h3>
        {state.incidents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 px-5 py-10 text-center text-sm text-slate-500">
            No incidents flagged yet. Run a bulk leak simulation above to generate analysis, email/SMS previews, and a regulator draft.
          </div>
        ) : (
          state.incidents.map((inc) => (
            <div
              key={inc.id}
              className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-5 text-sm"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="font-semibold text-white">
                  {inc.id} · {inc.incident_type}
                </div>
                <div className="text-xs font-mono text-slate-400 tabular-nums">
                  {inc.affected_count} users affected · Zero raw PII sent to AI ·{" "}
                  <span className="text-amber-300">{DRAFT_WATERMARK}</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-sky-300">
                  1. Scoped Incident Analysis Report
                </h4>
                <pre className="whitespace-pre-wrap font-sans text-sm text-slate-300 bg-slate-950 border border-slate-800 rounded-lg p-4 leading-relaxed">
                  {inc.ai_detailed_report}
                </pre>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <h4 className="text-xs font-semibold text-emerald-300">
                    2. Short Email Preview (EN / KN)
                  </h4>
                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-300 bg-slate-950 border border-slate-800 rounded-lg p-4 leading-relaxed">
                    {inc.user_email_preview}
                  </pre>
                </div>
                <div className="space-y-2.5">
                  <h4 className="text-xs font-semibold text-amber-300">
                    3. Short SMS Preview (under 160 chars)
                  </h4>
                  <div className="rounded-lg bg-slate-950 border border-slate-800 p-3.5 text-xs text-slate-200 space-y-1">
                    <div className="font-semibold text-sky-300">
                      English ({inc.user_sms_preview_en.length} chars)
                    </div>
                    <p>{inc.user_sms_preview_en}</p>
                  </div>
                  <div className="rounded-lg bg-slate-950 border border-slate-800 p-3.5 text-xs text-slate-200 space-y-1">
                    <div className="font-semibold text-amber-300">Kannada</div>
                    <p>{inc.user_sms_preview_kn}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <h4 className="text-xs font-semibold text-amber-300">
                  4. Regulator Incident Draft ({DRAFT_WATERMARK})
                </h4>
                <pre className="overflow-x-auto text-xs font-mono text-slate-300 bg-slate-950 border border-slate-800 rounded-lg p-4 max-h-56">
                  {JSON.stringify(inc.regulator_draft, null, 2)}
                </pre>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Access & Honeypot Logs */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            Access &amp; Honeypot Logs
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {state.accessLogs.length} events
          </span>
        </div>
        {state.accessLogs.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            No bulk exports or honeypot hits recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800 bg-slate-950/60">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Actor</th>
                  <th className="py-2.5 px-3 font-medium">Endpoint</th>
                  <th className="py-2.5 px-3 font-medium text-right">Records</th>
                  <th className="py-2.5 px-3 font-medium">Type</th>
                  <th className="py-2.5 px-4 font-medium text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono">
                {state.accessLogs.map((l) => (
                  <tr
                    key={l.id}
                    className={
                      l.is_honeypot === 1
                        ? "bg-rose-950/40 text-rose-200"
                        : "hover:bg-slate-800/30 text-slate-300"
                    }
                  >
                    <td className="py-2.5 px-4">{l.actor}</td>
                    <td className="py-2.5 px-3 text-slate-400">{l.endpoint}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">
                      {l.record_count}
                    </td>
                    <td className="py-2.5 px-3">
                      {l.is_honeypot === 1 ? "Honeypot" : "Bulk export"}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(l.timestamp).toLocaleTimeString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
