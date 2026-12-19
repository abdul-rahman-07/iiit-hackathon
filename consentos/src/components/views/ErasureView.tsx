"use client";

import { Clock, Download, Sparkles, Trash2 } from "lucide-react";
import { AppState, ErasureCert } from "../types";

interface ErasureViewProps {
  state: AppState;
  busy: string | null;
  retentionNotice: {
    title: string;
    body: string;
    certId: string;
  } | null;
  onDismissNotice: () => void;
  onEraseNow: () => void;
  onMinimize: () => void;
  onOperaSweep: () => void;
  onRetentionChange: (days: 7 | 30 | 90) => void;
  onRetentionExpire: () => void;
  onDownloadCert: (cert: ErasureCert) => void;
}

export function ErasureView({
  state,
  busy,
  retentionNotice,
  onDismissNotice,
  onEraseNow,
  onMinimize,
  onOperaSweep,
  onRetentionChange,
  onRetentionExpire,
  onDownloadCert,
}: ErasureViewProps) {
  return (
    <div className="space-y-6">
      {retentionNotice && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-4 text-sm text-amber-100 flex flex-wrap justify-between items-start gap-3">
          <div className="space-y-1 max-w-3xl">
            <div className="font-semibold text-amber-300">
              {retentionNotice.title}
            </div>
            <p className="text-amber-100/90">
              {retentionNotice.body}{" "}
              <span className="font-mono text-xs">({retentionNotice.certId})</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onDismissNotice}
            className="text-xs font-medium text-amber-300 hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Action Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold text-white">
              3-Layer Erasure
            </h3>
            <p className="text-sm text-slate-400">
              Overwrite {state.user.id} across SQL, profile store, and session cache, anonymise orders, and record a backup tombstone.
            </p>
          </div>
          <button
            type="button"
            onClick={onEraseNow}
            disabled={busy !== null}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
            Erase My Data Now
          </button>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold text-white">
              Data Minimization
            </h3>
            <p className="text-sm text-slate-400">
              Strip optional tracking attributes (location history, device info, marketing tags) for users who withdrew consent.
            </p>
          </div>
          <button
            type="button"
            onClick={onMinimize}
            disabled={busy !== null}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 text-sm font-semibold transition-colors disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            Purge Unnecessary Data
          </button>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold text-white">
              7-Day Inactivity Sweep
            </h3>
            <p className="text-sm text-slate-400">
              Run an automated Opera-style sweep to clear stale session caches and trim optional profiles inactive for 7+ days.
            </p>
          </div>
          <button
            type="button"
            onClick={onOperaSweep}
            disabled={busy !== null}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-sm font-semibold transition-colors disabled:opacity-50"
          >
            <Clock className="w-4 h-4" />
            Run 7-Day Sweep
          </button>
        </div>
      </div>

      {/* Retention Policy */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-white">
            Retention Period for {state.user.id}
          </h3>
          <p className="text-xs text-slate-400 font-mono tabular-nums">
            Expires: {state.user.retention_expires_at.slice(0, 10)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-950 border border-slate-800">
            {([7, 30, 90] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onRetentionChange(d)}
                disabled={busy !== null}
                className={`px-3 py-1.5 rounded-md text-xs font-mono tabular-nums transition-colors ${
                  state.user.retention_days === d
                    ? "bg-slate-800 text-white font-semibold"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {d} days
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onRetentionExpire}
            disabled={busy !== null}
            className="px-4 py-2 rounded-lg bg-purple-500 hover:bg-purple-400 text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            Simulate Retention Expiry
          </button>
        </div>
      </div>

      {/* Erasure Certificates History */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Erasure Proof Certificates ({state.erasureHistory.length})
        </h3>
        {state.erasureHistory.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 px-5 py-10 text-center text-sm text-slate-500">
            No erasure certificates issued yet. Run a 3-layer erasure or retention expiry simulation above.
          </div>
        ) : (
          <div className="space-y-3">
            {state.erasureHistory.map((cert) => (
              <div
                key={cert.certificate_id}
                className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3 text-sm"
              >
                <div className="flex flex-wrap justify-between items-center gap-3">
                  <div className="space-y-0.5">
                    <div className="font-semibold text-white">
                      {cert.certificate_id}
                      <span className="mx-2 text-slate-600">·</span>
                      <span className="font-mono text-xs text-slate-300">
                        {cert.trigger_type}
                      </span>
                      <span className="mx-2 text-slate-600">·</span>
                      <span className="font-mono text-xs text-emerald-400 tabular-nums">
                        {cert.residual_pii_count} residual PII
                      </span>
                    </div>
                    <div className="font-mono text-xs text-slate-400">
                      Tombstone: {cert.backup_tombstone_id} · Orders:{" "}
                      {cert.records_anonymised.orders_anonymised_key}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDownloadCert(cert)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download JSON
                  </button>
                </div>
                <div className="font-mono text-xs text-slate-500 break-all">
                  hash_proof: {cert.hash_proof}
                </div>
                <p className="text-xs text-amber-200/90 border-t border-slate-800 pt-2.5">
                  {cert.limitation_note}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
