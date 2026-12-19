"use client";

import { Cpu, Database, FileJson, Layers } from "lucide-react";
import { SANDBOX_OTP_CODE } from "@/lib/constants";
import { AppState } from "../types";

interface LineageViewProps {
  state: AppState;
  displayEmail: string;
  rawStorage: Record<string, unknown> | null;
  onUnlockRaw: () => void;
}

export function LineageView({
  state,
  displayEmail,
  rawStorage,
  onUnlockRaw,
}: LineageViewProps) {
  return (
    <div className="space-y-6">
      {/* 3-Layer Visual Lineage */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Database className="w-4 h-4 text-emerald-400" />
            Layer 1 · SQL Store
          </div>
          <div className="space-y-1.5 text-xs font-mono text-slate-300">
            <div>name: {state.user.name}</div>
            <div>email: {displayEmail}</div>
            <div>
              orders:{" "}
              <span className="tabular-nums">{state.orders.length}</span> (
              {state.orders[0]?.user_id ?? "none"})
            </div>
            <div className="text-slate-500 pt-1">
              status: {state.user.is_erased ? "Erased" : "Active"}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Layers className="w-4 h-4 text-sky-400" />
            Layer 2 · Profile Store
          </div>
          <div className="text-xs font-mono space-y-1.5">
            <div className={state.layer2Profile ? "text-sky-300" : "text-slate-500"}>
              {state.layer2Profile ? "Active profile object" : "Deleted / purged"}
            </div>
            {state.layer2Profile && (
              <pre className="text-[11px] text-slate-400 overflow-x-auto max-h-36 pt-1">
                {JSON.stringify(state.layer2Profile, null, 2)}
              </pre>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Cpu className="w-4 h-4 text-amber-400" />
            Layer 3 · Session Cache
          </div>
          <div className="text-xs font-mono space-y-1.5">
            <div className={state.layer3Cache ? "text-amber-300" : "text-slate-500"}>
              {state.layer3Cache ? "Active cache entry" : "Purged"}
            </div>
            {state.layer3Cache && (
              <pre className="text-[11px] text-slate-400 overflow-x-auto max-h-36 pt-1">
                {JSON.stringify(state.layer3Cache, null, 2)}
              </pre>
            )}
          </div>
        </div>
      </div>

      {/* Regulator-Only Raw DB Gate */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-white flex items-center gap-2">
              <FileJson className="w-4 h-4 text-amber-400" />
              Regulator Raw Database Inspector
            </div>
            <p className="text-xs text-slate-400">
              Requires Regulator role and 2FA OTP ({SANDBOX_OTP_CODE}) for read-only audit access across all 3 layers.
            </p>
          </div>
          <button
            type="button"
            onClick={onUnlockRaw}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap"
          >
            {rawStorage ? "Refresh Inspector (2FA)" : "Unlock Raw DB (2FA)"}
          </button>
        </div>

        {rawStorage ? (
          <pre className="rounded-lg bg-slate-950 border border-slate-800 p-4 text-xs font-mono text-emerald-200 overflow-x-auto max-h-96">
            {JSON.stringify(rawStorage, null, 2)}
          </pre>
        ) : (
          <div className="rounded-lg border border-dashed border-slate-800 px-4 py-8 text-center text-sm text-slate-500">
            Locked by default. Complete Regulator 2FA to inspect raw database rows.
          </div>
        )}
      </div>

      {/* Backup Tombstones */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-white">
            Backup Tombstones
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-400">
            {state.tombstones.length} records
          </span>
        </div>
        {state.tombstones.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            No tombstones recorded yet. Erase a user to create a backup re-sweep marker.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800 bg-slate-950/60">
                <tr>
                  <th className="py-2.5 px-4 font-medium">Tombstone ID</th>
                  <th className="py-2.5 px-3 font-medium">User</th>
                  <th className="py-2.5 px-3 font-medium">Rule Note</th>
                  <th className="py-2.5 px-4 font-medium text-right">Erased At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono">
                {state.tombstones.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-800/30 text-slate-300">
                    <td className="py-2.5 px-4 text-sky-300">{t.id}</td>
                    <td className="py-2.5 px-3 text-slate-200">{t.user_id}</td>
                    <td className="py-2.5 px-3 font-sans text-slate-400">
                      {t.rule_note}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums text-slate-500 whitespace-nowrap">
                      {new Date(t.erased_at).toLocaleString()}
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
