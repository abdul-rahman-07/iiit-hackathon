"use client";

import { Mail, MapPin, PhoneCall, Send, Share2 } from "lucide-react";
import { CONSENT_PAIRS } from "@/lib/constants";
import { ActionLog, AppState, Lang, Role } from "../types";

const ICONS: Record<string, typeof Mail> = {
  order_email: Mail,
  promo_email: Send,
  delivery_call: PhoneCall,
  location_trends: MapPin,
  third_party_share: Share2,
};

interface ShoppingAppViewProps {
  state: AppState;
  role: Role;
  lang: Lang;
  busy: string | null;
  displayEmail: string;
  displayPhone: string;
  actionLogs: ActionLog[];
  onSeedAction: (pair: (typeof CONSENT_PAIRS)[number]) => void;
}

export function ShoppingAppView({
  state,
  role,
  lang,
  busy,
  displayEmail,
  displayPhone,
  actionLogs,
  onSeedAction,
}: ShoppingAppViewProps) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left: Subject & Action Triggers */}
      <div className="xl:col-span-5 space-y-5">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold text-white">
              {state.user.name}
            </h3>
            <span className="text-xs font-mono text-slate-400">
              {state.user.id}
            </span>
          </div>
          <div className="space-y-1 text-sm font-mono text-slate-300">
            <div>email: {displayEmail}</div>
            <div>phone: {displayPhone}</div>
            <div className="text-xs text-slate-500 pt-1">
              {role === "user"
                ? "user_key: Hidden in User view"
                : `user_key: ${state.user.user_key}`}
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-200">
            Consent-Gated Outbound Actions
          </h3>
          <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
            {CONSENT_PAIRS.map((pair) => {
              const Icon = ICONS[pair.seedActionKey] ?? Send;
              const consent = state.consents.find(
                (c) => c.field === pair.field && c.purpose === pair.purpose
              );
              const active =
                Boolean(consent?.granted) &&
                !state.user.is_erased &&
                !state.security.db_locked;
              const statusLabel = state.security.db_locked
                ? "Locked"
                : active
                ? "Allowed"
                : "Blocked";

              return (
                <button
                  key={pair.seedActionKey}
                  type="button"
                  onClick={() => onSeedAction(pair)}
                  disabled={busy !== null}
                  className="w-full text-left px-4 py-3.5 hover:bg-slate-800/60 flex items-center justify-between gap-3 transition-colors disabled:opacity-60"
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 text-sky-400 shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-white truncate">
                        {lang === "en" ? pair.actionButtonEn : pair.actionButtonKn}
                      </span>
                      <span className="block text-xs font-mono text-slate-500">
                        {pair.field} · {pair.purpose}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`text-xs font-medium shrink-0 ${
                      state.security.db_locked
                        ? "text-rose-400"
                        : active
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    {statusLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right: Live Middleware Response Stream */}
      <div className="xl:col-span-7 space-y-5">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-base font-semibold text-white">
              Live Middleware Responses
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {actionLogs.length} recent calls
            </span>
          </div>

          {actionLogs.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-800 px-4 py-12 text-center space-y-1">
              <div className="text-sm font-medium text-slate-300">
                No actions triggered yet
              </div>
              <p className="text-xs text-slate-500">
                Select any outbound action on the left to test live HTTP 200, 403, or 423 gating.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {actionLogs.map((l) => (
                <div key={l.id} className="py-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`text-xs font-mono font-semibold ${
                        l.status === 200 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {l.badge}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                      {l.ts}
                    </span>
                  </div>
                  <p className="text-sm text-slate-200">{l.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Orders Context */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-white">
            Linked Order Ledger ({state.orders.length})
          </h3>
          {state.orders.length === 0 ? (
            <p className="text-xs text-slate-500">No orders found for this subject.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Order ID</th>
                    <th className="py-2 pr-3 font-medium">Product</th>
                    <th className="py-2 pr-3 font-medium">Reference</th>
                    <th className="py-2 pr-3 font-medium text-right">Amount</th>
                    <th className="py-2 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 font-mono">
                  {state.orders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3 text-slate-200">{o.id}</td>
                      <td className="py-2.5 pr-3 font-sans text-slate-300">
                        {o.product}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-400">{o.user_id}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-slate-200">
                        ₹{o.amount.toLocaleString("en-IN")}
                      </td>
                      <td className="py-2.5 text-right text-slate-300">
                        {o.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
