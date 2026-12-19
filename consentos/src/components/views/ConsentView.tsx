"use client";

import { Lock } from "lucide-react";
import { CONSENT_PAIRS, SANDBOX_OAUTH_TOKEN } from "@/lib/constants";
import { AppState, ConsentItem, Lang } from "../types";

interface ConsentViewProps {
  state: AppState;
  lang: Lang;
  busy: string | null;
  onToggleConsent: (item: ConsentItem) => void;
  onOpenGuardianModal: () => void;
  onSwitchUser: (userId: string) => void;
}

export function ConsentView({
  state,
  lang,
  busy,
  onToggleConsent,
  onOpenGuardianModal,
  onSwitchUser,
}: ConsentViewProps) {
  const locked = state.user.is_minor && !state.user.guardian_verified;

  return (
    <div className="space-y-6">
      {/* Minor Protection Banner */}
      {locked && (
        <div className="rounded-xl border border-indigo-500/40 bg-indigo-950/30 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <div className="text-sm font-semibold text-indigo-200 flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-400" />
              Minor Protection Active — {state.user.id}, Age {state.user.age}
            </div>
            <p className="text-sm text-indigo-100/80">
              No Aadhaar or government ID input fields are used. Complete simulated DigiLocker Sandbox OAuth to verify guardian consent and unlock these toggles.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenGuardianModal}
            className="px-4 py-2.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            Verify Guardian (Sandbox OAuth)
          </button>
        </div>
      )}

      {state.user.is_minor && state.user.guardian_verified && (
        <div className="rounded-xl border border-teal-500/40 bg-teal-950/25 px-5 py-3.5 text-sm text-teal-200 flex flex-wrap justify-between items-center gap-2">
          <span className="font-medium">
            Guardian Verified (GOVT_OAUTH_VERIFIED)
          </span>
          <span className="font-mono text-xs text-teal-300">
            {state.user.guardian_token || SANDBOX_OAUTH_TOKEN}
          </span>
        </div>
      )}

      {/* Header bar with quick subject switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-slate-400">
          Subject: <span className="text-white font-medium">{state.user.name}</span>
          <span className="mx-2 text-slate-600">·</span>
          <span className="font-mono text-xs text-slate-300">{state.user.id}</span>
          <span className="mx-2 text-slate-600">·</span>
          <span className="font-mono tabular-nums text-xs text-slate-300">
            Age {state.user.age}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSwitchUser("user_402")}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors ${
              state.user.id === "user_402"
                ? "bg-slate-800 border-slate-600 text-white"
                : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
            }`}
          >
            user_402 (Adult)
          </button>
          <button
            type="button"
            onClick={() => onSwitchUser("user_405")}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors ${
              state.user.id === "user_405"
                ? "bg-slate-800 border-slate-600 text-white"
                : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
            }`}
          >
            user_405 (Minor)
          </button>
        </div>
      </div>

      {/* Purpose-Specific Consent List */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/60 divide-y divide-slate-800 overflow-hidden">
        {state.consents.map((item) => {
          const meta = CONSENT_PAIRS.find(
            (p) => p.field === item.field && p.purpose === item.purpose
          );
          return (
            <div
              key={item.id}
              className="p-5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h3 className="text-base font-semibold text-white">
                    {lang === "en" ? meta?.labelEn : meta?.labelKn}
                  </h3>
                  <span className="text-xs text-slate-400">
                    {item.is_essential ? "Essential" : "Optional"}
                  </span>
                </div>
                <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                  {lang === "en" ? item.why_needed_en : item.why_needed_kn}
                </p>
                <div className="text-xs font-mono text-slate-500">
                  {item.field} · {item.purpose}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onToggleConsent(item)}
                disabled={busy !== null || locked}
                className={`shrink-0 min-w-[116px] px-4 py-2 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-40 whitespace-nowrap ${
                  locked
                    ? "bg-indigo-950/50 text-indigo-300 border-indigo-500/40"
                    : item.granted
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/25"
                    : "bg-rose-500/15 text-rose-300 border-rose-500/40 hover:bg-rose-500/25"
                }`}
              >
                {locked
                  ? "Locked"
                  : item.granted
                  ? "Granted"
                  : "Withdrawn"}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
