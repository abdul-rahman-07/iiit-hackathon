"use client";

import { AppState } from "../types";

interface AuditLogViewProps {
  state: AppState;
  busy: string | null;
  onVerifyChain: () => void;
  onSimulateTamper: () => void;
}

export function AuditLogView({
  state,
  busy,
  onVerifyChain,
  onSimulateTamper,
}: AuditLogViewProps) {
  return (
    <div className="space-y-6">
      {/* Integrity Summary & Controls */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs text-slate-400">Chain Integrity</div>
          <div
            className={`text-xl font-semibold ${
              state.chainVerification.valid
                ? "text-emerald-400"
                : "text-rose-400"
            }`}
          >
            {state.chainVerification.valid
              ? `Valid (${state.chainVerification.totalEntries} blocks intact)`
              : `Tamper detected at row #${state.chainVerification.brokenAtId}`}
          </div>
          {!state.chainVerification.valid && state.chainVerification.reason && (
            <p className="text-xs text-rose-300 font-mono">
              {state.chainVerification.reason}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onVerifyChain}
            disabled={busy !== null}
            className="px-4 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-200 text-sm font-medium transition-colors whitespace-nowrap"
          >
            Verify Chain
          </button>
          <button
            type="button"
            onClick={onSimulateTamper}
            disabled={busy !== null}
            className="px-4 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-200 text-sm font-medium transition-colors whitespace-nowrap"
          >
            Simulate Tamper
          </button>
        </div>
      </div>

      {/* Full Hash-Chained Log Table */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            SHA-256 Hash-Chained Audit Log
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            Showing latest {state.consentLogs.length} entries
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-slate-400 border-b border-slate-800 bg-slate-950/60">
              <tr>
                <th className="py-2.5 px-4 font-medium">ID</th>
                <th className="py-2.5 px-3 font-medium">User</th>
                <th className="py-2.5 px-3 font-medium">Field / Purpose</th>
                <th className="py-2.5 px-3 font-medium">Action</th>
                <th className="py-2.5 px-3 font-medium">Actor</th>
                <th className="py-2.5 px-3 font-medium">Hash</th>
                <th className="py-2.5 px-4 font-medium text-right">Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono">
              {state.consentLogs.map((r) => {
                const isBroken = state.chainVerification.brokenAtId === r.id;
                return (
                  <tr
                    key={r.id}
                    className={
                      isBroken
                        ? "bg-rose-950/40 text-rose-200"
                        : "hover:bg-slate-800/30 text-slate-300"
                    }
                  >
                    <td className="py-2.5 px-4 tabular-nums text-slate-500">
                      #{r.id}
                    </td>
                    <td className="py-2.5 px-3 text-slate-200">{r.user_id}</td>
                    <td className="py-2.5 px-3 text-slate-400">
                      {r.field} · {r.purpose}
                    </td>
                    <td
                      className={`py-2.5 px-3 font-semibold ${
                        isBroken ? "text-rose-300" : "text-sky-300"
                      }`}
                    >
                      {r.action}
                    </td>
                    <td className="py-2.5 px-3 text-slate-400">{r.actor}</td>
                    <td className="py-2.5 px-3 text-emerald-300">
                      {r.hash.slice(0, 14)}…
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(r.timestamp).toLocaleTimeString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
