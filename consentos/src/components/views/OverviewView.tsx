"use client";

import { ArrowRight, Search } from "lucide-react";
import { AppState, Lang, Role, ViewId } from "../types";
import { SupabaseTestPanel } from "../SupabaseTestPanel";

interface OverviewViewProps {
  state: AppState;
  role: Role;
  lang: Lang;
  searchInput: string;
  onSearchInputChange: (val: string) => void;
  onLookup: (query: string) => void;
  onSelectView: (view: ViewId) => void;
  displayEmail: string;
  displayPhone: string;
}

export function OverviewView({
  state,
  role,
  lang,
  searchInput,
  onSearchInputChange,
  onLookup,
  onSelectView,
  displayEmail,
  displayPhone,
}: OverviewViewProps) {
  const grantedCount = state.consents.filter((c) => c.granted).length;

  const modules: Array<{
    view: ViewId;
    title: string;
    metric: string;
    detail: string;
    tone?: "ok" | "warn" | "err";
  }> = [
    {
      view: "shopping",
      title: "Shopping App",
      metric: `${state.stats.totalBlockedAttempts} blocked`,
      detail:
        "Run live outbound actions like order emails, promos, and delivery calls against the consent gate.",
      tone: state.stats.totalBlockedAttempts > 0 ? "warn" : undefined,
    },
    {
      view: "consent",
      title: "Consent Controls",
      metric: `${grantedCount} of ${state.consents.length} active`,
      detail:
        state.user.is_minor && !state.user.guardian_verified
          ? "Minor protection is active. Verify guardian consent to unlock toggles."
          : "Grant or withdraw purpose-specific permissions without bundled consent.",
      tone: state.user.is_minor && !state.user.guardian_verified ? "warn" : "ok",
    },
    {
      view: "audit",
      title: "Hash Audit Log",
      metric: state.chainVerification.valid
        ? `Valid · ${state.chainVerification.totalEntries} blocks`
        : `Broken at #${state.chainVerification.brokenAtId}`,
      detail:
        "Inspect the tamper-evident SHA-256 chain and run integrity checks or tamper simulations.",
      tone: state.chainVerification.valid ? "ok" : "err",
    },
    {
      view: "erasure",
      title: "Erasure & Retention",
      metric: `${state.user.retention_days}-day policy · ${state.erasureHistory.length} certs`,
      detail:
        "Erase personal data across all 3 layers, run minimization sweeps, and download proof certificates.",
    },
    {
      view: "lineage",
      title: "Data Lineage & Inspector",
      metric: `${state.stats.totalTombstones} tombstones`,
      detail:
        "Check live records across SQL, profile store, and session cache, plus 2FA regulator inspection.",
    },
    {
      view: "breach",
      title: "Honeypot & Breach",
      metric: state.security.db_locked
        ? "Database sealed (423)"
        : `${state.stats.totalIncidents} incidents`,
      detail:
        "Test decoy API lockdowns, bulk export alerts, email/SMS previews, and draft regulator reports.",
      tone: state.security.db_locked
        ? "err"
        : state.stats.totalIncidents > 0
        ? "warn"
        : undefined,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Subject Search Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onLookup(searchInput.trim() || "user_402");
        }}
        className="flex flex-wrap gap-2 items-center"
      >
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
            placeholder={
              role === "user"
                ? "Search by User ID (e.g., user_402)"
                : "Search by User ID or SHA-256 user_key"
            }
            className="w-full pl-9 pr-3 py-2.5 rounded-lg bg-slate-900 border border-slate-800 text-sm font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          Lookup Subject
        </button>
        <button
          type="button"
          onClick={() => {
            onSearchInputChange("user_402");
            onLookup("user_402");
          }}
          className="px-3.5 py-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-mono text-slate-200 transition-colors whitespace-nowrap shrink-0"
        >
          user_402 · Sunita
        </button>
        <button
          type="button"
          onClick={() => {
            onSearchInputChange("user_405");
            onLookup("user_405");
          }}
          className="px-3.5 py-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-mono text-indigo-300 transition-colors whitespace-nowrap shrink-0"
        >
          user_405 · Aarav (14)
        </button>
      </form>

      {/* Collection Notice */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-5 py-3.5 text-sm text-slate-300 leading-relaxed">
        <span className="font-semibold text-white">
          {lang === "en" ? "Collection Notice: " : "ಮಾಹಿತಿ ಸಂಗ್ರಹಣಾ ಸೂಚನೆ: "}
        </span>
        {lang === "en"
          ? "We collect only your email, phone, address, and optional location to deliver dress orders. You can withdraw optional consent or erase all 3 storage layers anytime."
          : "ನಿಮ್ಮ ಉಡುಪಿನ ಆರ್ಡರ್‌ಗಳನ್ನು ತಲುಪಿಸಲು ಇಮೇಲ್, ಫೋನ್, ವಿಳಾಸ ಮತ್ತು ಐಚ್ಛಿಕ ಸ್ಥಳವನ್ನು ಮಾತ್ರ ಸಂಗ್ರಹಿಸಲಾಗುತ್ತದೆ. ನೀವು ಯಾವಾಗ ಬೇಕಾದರೂ ಸಮ್ಮತಿ ಹಿಂಪಡೆಯಬಹುದು ಅಥವಾ ಡೇಟಾ ಅಳಿಸಬಹುದು."}
      </div>

      {/* Primary KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-1">
          <div className="text-xs text-slate-400">Active Subject</div>
          <div className="text-sm font-semibold text-white truncate">
            {state.user.name}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-500">
            {state.user.id} · Age {state.user.age}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-1">
          <div className="text-xs text-slate-400">Database Security</div>
          <div
            className={`text-sm font-semibold ${
              state.security.db_locked ? "text-rose-400" : "text-emerald-400"
            }`}
          >
            {state.security.db_locked ? "Sealed (423)" : "Open"}
          </div>
          <div className="text-xs text-slate-500">Honeypot guard</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-1">
          <div className="text-xs text-slate-400">Hash Chain</div>
          <div
            className={`text-sm font-semibold ${
              state.chainVerification.valid
                ? "text-emerald-400"
                : "text-rose-400"
            }`}
          >
            {state.chainVerification.valid ? "Valid" : "Broken"}
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-500">
            {state.chainVerification.totalEntries} blocks
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-1">
          <div className="text-xs text-slate-400">Blocked Requests</div>
          <div className="text-xl font-semibold tabular-nums text-amber-400">
            {state.stats.totalBlockedAttempts}
          </div>
          <div className="text-xs text-slate-500">HTTP 403 denied</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-1">
          <div className="text-xs text-slate-400">Backup Tombstones</div>
          <div className="text-xl font-semibold tabular-nums text-sky-400">
            {state.stats.totalTombstones}
          </div>
          <div className="text-xs text-slate-500">Erasure markers</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-1">
          <div className="text-xs text-slate-400">Open Incidents</div>
          <div className="text-xl font-semibold tabular-nums text-rose-400">
            {state.stats.totalIncidents}
          </div>
          <div className="text-xs text-slate-500">Flagged breaches</div>
        </div>
      </div>

      {/* Subject Details Snapshot */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-white">
            Current Profile Snapshot
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono text-slate-300">
            <span>{displayEmail}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>{displayPhone}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>
              {state.user.is_erased ? "Erased across 3 layers" : "Active record"}
            </span>
          </div>
          {(role === "developer" || role === "regulator") && state.user.user_key && (
            <div className="text-xs font-mono text-sky-300 pt-1 break-all">
              user_key: {state.user.user_key}
            </div>
          )}
        </div>
        <div className="text-xs text-slate-400 tabular-nums">
          Total users: <span className="text-slate-200 font-mono">{state.stats.totalUsers}</span>
          <span className="mx-2 text-slate-600">·</span>
          Erased: <span className="text-slate-200 font-mono">{state.stats.erasedUsers}</span>
          <span className="mx-2 text-slate-600">·</span>
          Role: <span className="text-slate-200 capitalize">{role}</span>
        </div>
      </div>

      {/* Live Supabase Connection Test */}
      <SupabaseTestPanel />

      {/* Module Directory Grid */}
      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Dedicated Interfaces
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {modules.map((m) => (
            <button
              key={m.view}
              type="button"
              onClick={() => onSelectView(m.view)}
              className="group text-left rounded-xl border border-slate-800 bg-slate-900/60 hover:bg-slate-900 hover:border-slate-700 p-5 transition-colors flex flex-col justify-between gap-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <div className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-base font-semibold text-white">
                    {m.title}
                  </span>
                  <span
                    className={`text-xs font-mono tabular-nums whitespace-nowrap shrink-0 ${
                      m.tone === "err"
                        ? "text-rose-400"
                        : m.tone === "warn"
                        ? "text-amber-400"
                        : m.tone === "ok"
                        ? "text-emerald-400"
                        : "text-slate-400"
                    }`}
                  >
                    {m.metric}
                  </span>
                </div>
                <p className="text-sm text-slate-400 leading-relaxed">
                  {m.detail}
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-400 group-hover:translate-x-0.5 transition-transform">
                <span>Open interface</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
