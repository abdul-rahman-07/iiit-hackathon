"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  LogIn,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  ShieldOff,
  Unlock,
} from "lucide-react";
import {
  CONSENT_PAIRS,
  LIMITATION_TEXT,
  MANDATORY_BADGE,
  SANDBOX_OAUTH_TOKEN,
  SANDBOX_OTP_CODE,
} from "@/lib/constants";
import { SidebarNav } from "@/components/SidebarNav";
import { AuthModal, AuthUser } from "@/components/AuthModal";
import {
  ActionLog,
  AppState,
  ConsentItem,
  ErasureCert,
  Lang,
  Role,
  VIEW_META,
  ViewId,
} from "@/components/types";
import { OverviewView } from "@/components/views/OverviewView";
import { ShoppingAppView } from "@/components/views/ShoppingAppView";
import { ConsentView } from "@/components/views/ConsentView";
import { AuditLogView } from "@/components/views/AuditLogView";
import { ErasureView } from "@/components/views/ErasureView";
import { LineageView } from "@/components/views/LineageView";
import { BreachView } from "@/components/views/BreachView";
import { BoundariesView } from "@/components/views/BoundariesView";

export default function ConsentOSPage() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeView, setActiveView] = useState<ViewId>("overview");
  const [role, setRole] = useState<Role>("user");
  const [lang, setLang] = useState<Lang>("en");
  const [maskPii, setMaskPii] = useState(true);
  const [searchInput, setSearchInput] = useState("user_402");
  const [activeQuery, setActiveQuery] = useState("user_402");

  const [state, setState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: "ok" | "warn" | "err";
    text: string;
  } | null>(null);
  const [actionLogs, setActionLogs] = useState<ActionLog[]>([]);
  const [retentionNotice, setRetentionNotice] = useState<{
    title: string;
    body: string;
    certId: string;
  } | null>(null);

  const [otpModal, setOtpModal] = useState<{
    purpose: "unmask" | "unlock_db" | "inspect_raw";
    title: string;
  } | null>(null);
  const [otpInput, setOtpInput] = useState("");
  const [guardianModalOpen, setGuardianModalOpen] = useState(false);
  const [rawStorage, setRawStorage] = useState<Record<string, unknown> | null>(
    null
  );

  // Supabase Auth session kept strictly in React memory (not localStorage/sessionStorage).
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authToken, setAuthToken] = useState<string | null>(null);

  // Close drawer by default on narrow mobile screens
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setSidebarOpen(false);
    }
  }, []);

  const loadState = useCallback(async (q: string, r: Role) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/state?query=${encodeURIComponent(q)}&role=${r}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", text: data.error || "Lookup failed" });
      } else {
        setState(data as AppState);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState(activeQuery, role);
  }, [activeQuery, role, loadState]);

  const handleReset = async () => {
    setBusy("reset");
    setRawStorage(null);
    setRetentionNotice(null);
    setActionLogs([]);
    setMaskPii(true);
    try {
      const res = await fetch("/api/reset", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        setSearchInput("user_402");
        setActiveQuery("user_402");
        setToast({
          type: "ok",
          text: `Reset 3 layers: ${data.summary.totalUsers} users, ${data.summary.layer2Profiles} profiles, ${data.summary.layer3Caches} caches (${data.summary.inactiveOver7DaysSeeded} stale ≥7d for Opera sweep).`,
        });
        await loadState("user_402", role);
      }
    } finally {
      setBusy(null);
    }
  };

  const handleSeedAction = async (pair: (typeof CONSENT_PAIRS)[number]) => {
    if (!state) return;
    setBusy(`act-${pair.seedActionKey}`);
    try {
      const res = await fetch("/api/middleware/access-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: state.user.id,
          actionKey: pair.seedActionKey,
        }),
      });
      const data = await res.json();
      setActionLogs((prev) => [
        {
          id: `${Date.now()}-${Math.random()}`,
          status: res.status,
          badge: data.badge || `HTTP ${res.status}`,
          message: data.message || data.reason || "",
          ts: new Date().toLocaleTimeString(),
        },
        ...prev.slice(0, 7),
      ]);
      await loadState(activeQuery, role);
    } finally {
      setBusy(null);
    }
  };

  const handleToggleConsent = async (item: ConsentItem) => {
    if (!state) return;
    setBusy(`c-${item.id}`);
    try {
      const res = await fetch("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: state.user.id,
          field: item.field,
          purpose: item.purpose,
          granted: !item.granted,
          actor: `${role}_view`,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ type: "err", text: data.error || "Update blocked" });
      } else {
        setToast({
          type: "ok",
          text: `${data.action} ${item.field}/${item.purpose} (log #${data.logEntry.id})`,
        });
        await loadState(activeQuery, role);
      }
    } finally {
      setBusy(null);
    }
  };

  const handleVerifyChain = async () => {
    setBusy("verify");
    try {
      const res = await fetch("/api/consent/verify", { cache: "no-store" });
      const data = await res.json();
      setToast({
        type: data.valid ? "ok" : "err",
        text: data.valid
          ? `SHA-256 Chain VALID (${data.totalEntries} blocks intact)`
          : `TAMPER DETECTED at row #${data.brokenAtId}: ${data.reason}`,
      });
      await loadState(activeQuery, role);
    } finally {
      setBusy(null);
    }
  };

  const handleSimulateTamper = async () => {
    setBusy("tamper");
    try {
      const res = await fetch("/api/consent/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: state?.user.id || "user_402" }),
      });
      const data = await res.json();
      if (res.ok) {
        setToast({
          type: "warn",
          text: `Tampered row #${data.tampered.tamperedRowId}. Chain verification now reports BROKEN.`,
        });
        await loadState(activeQuery, role);
      }
    } finally {
      setBusy(null);
    }
  };

  const handleGuardianOAuth = async () => {
    if (!state) return;
    setBusy("guardian");
    try {
      const res = await fetch("/api/guardian/oauth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: state.user.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setGuardianModalOpen(false);
        setToast({
          type: "ok",
          text: `GOVT_OAUTH_VERIFIED (${data.oauth_token}) logged in SHA-256 chain. Minor toggles unlocked.`,
        });
        await loadState(activeQuery, role);
      } else {
        setToast({ type: "err", text: data.error });
      }
    } finally {
      setBusy(null);
    }
  };

  const handleOtpSubmit = async () => {
    if (!otpModal) return;
    if (otpInput.trim() !== SANDBOX_OTP_CODE) {
      setToast({
        type: "err",
        text: `Invalid 2FA OTP. Use sandbox code ${SANDBOX_OTP_CODE}.`,
      });
      return;
    }

    if (otpModal.purpose === "unmask") {
      setMaskPii(false);
      setOtpModal(null);
      setOtpInput("");
      setToast({ type: "ok", text: "2FA passed: PII unmasked for this session." });
      return;
    }

    if (otpModal.purpose === "unlock_db") {
      const res = await fetch("/api/security/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp: otpInput.trim(), role: "regulator" }),
      });
      const data = await res.json();
      if (res.ok) {
        setOtpModal(null);
        setOtpInput("");
        setToast({ type: "ok", text: data.message });
        await loadState(activeQuery, role);
      } else {
        setToast({ type: "err", text: data.error });
      }
      return;
    }

    if (otpModal.purpose === "inspect_raw" && state) {
      const res = await fetch(
        `/api/storage/inspect?role=regulator&otp=${encodeURIComponent(
          otpInput.trim()
        )}&userId=${encodeURIComponent(state.user.id)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok) {
        setRawStorage(data as Record<string, unknown>);
        setOtpModal(null);
        setOtpInput("");
        setToast({
          type: "ok",
          text: "Regulator 2FA passed: Raw 3-layer storage unlocked (read-only).",
        });
      } else {
        setToast({ type: "err", text: data.error });
      }
    }
  };

  const handleEraseNow = async () => {
    if (!state) return;
    setBusy("erase");
    try {
      const res = await fetch("/api/erasure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: state.user.id }),
      });
      const data = await res.json();
      if (res.ok) {
        setToast({
          type: "warn",
          text: `3-Layer Erasure complete. Residual PII: ${data.certificate.residual_pii_count} | Tombstone: ${data.certificate.backup_tombstone_id} | Cert: ${data.certificate.certificate_id}`,
        });
        await loadState(activeQuery, role);
      } else {
        setToast({ type: "err", text: data.error });
      }
    } finally {
      setBusy(null);
    }
  };

  const handleMinimize = async () => {
    setBusy("min");
    try {
      const res = await fetch("/api/erasure/minimize", { method: "POST" });
      const data = await res.json();
      setToast({
        type: res.ok ? "ok" : "err",
        text: res.ok
          ? `Data minimization complete: stripped (${data.fieldsRemoved.join(", ")}) for ${data.usersMinimized} user(s).`
          : data.error,
      });
      await loadState(activeQuery, role);
    } finally {
      setBusy(null);
    }
  };

  const handleOperaSweep = async () => {
    setBusy("opera");
    try {
      const res = await fetch("/api/erasure/opera-sweep", { method: "POST" });
      const data = await res.json();
      setToast({
        type: res.ok ? "ok" : "err",
        text: res.ok
          ? `7-Day sweep complete: purged ${data.cachesPurged} stale session caches and trimmed ${data.profilesTrimmed} profiles.`
          : data.error,
      });
      await loadState(activeQuery, role);
    } finally {
      setBusy(null);
    }
  };

  const handleRetentionChange = async (days: 7 | 30 | 90) => {
    if (!state) return;
    setBusy("ret-upd");
    try {
      const res = await fetch("/api/retention", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: state.user.id,
          mode: "update",
          retentionDays: days,
        }),
      });
      if (res.ok) {
        setToast({
          type: "ok",
          text: `Retention period updated to ${days} days for ${state.user.id}.`,
        });
        await loadState(activeQuery, role);
      }
    } finally {
      setBusy(null);
    }
  };

  const handleRetentionExpire = async () => {
    if (!state) return;
    setBusy("ret-exp");
    try {
      const res = await fetch("/api/retention", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: state.user.id,
          mode: "simulate_expiry",
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setRetentionNotice({
          title:
            lang === "en"
              ? data.advanceNotice.notice_title_en
              : data.advanceNotice.notice_title_kn,
          body:
            lang === "en"
              ? data.advanceNotice.notice_body_en
              : data.advanceNotice.notice_body_kn,
          certId: data.certificate.certificate_id,
        });
        await loadState(activeQuery, role);
      } else {
        setToast({ type: "err", text: data.error });
      }
    } finally {
      setBusy(null);
    }
  };

  const handleHoneypotTrip = async () => {
    setBusy("honeypot");
    try {
      const res = await fetch("/api/v1/internal/users-dump-fake", {
        cache: "no-store",
      });
      const data = await res.json();
      setToast({
        type: "err",
        text: `${data.badge} — Unlock via Regulator role + 2FA (${SANDBOX_OTP_CODE}).`,
      });
      await loadState(activeQuery, role);
    } finally {
      setBusy(null);
    }
  };

  const handleSimulateBreach = async () => {
    setBusy("breach");
    try {
      const res = await fetch("/api/breach/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actor: "ext_marketing_sync" }),
      });
      const data = await res.json();
      if (res.ok) {
        setToast({
          type: "warn",
          text: `Bulk leak flagged (${data.incident.id}): ${data.exportedCount} users exposed. Draft report and previews generated.`,
        });
        await loadState(activeQuery, role);
      } else {
        setToast({ type: "err", text: data.error });
      }
    } finally {
      setBusy(null);
    }
  };

  const downloadCert = (cert: ErasureCert) => {
    const blob = new Blob([JSON.stringify(cert, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${cert.certificate_id}_${cert.user_id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const switchUser = (userId: string) => {
    setSearchInput(userId);
    setActiveQuery(userId);
  };

  const handleSignOut = async () => {
    const token = authToken;
    setAuthUser(null);
    setAuthToken(null);
    try {
      await fetch("/api/auth/signout", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    } catch {
      // Session state is already cleared from memory.
    }
    setToast({ type: "ok", text: "Signed out." });
  };

  const displayEmail = state
    ? maskPii
      ? state.user.masked_email
      : state.user.email
    : "";
  const displayPhone = state
    ? maskPii
      ? state.user.masked_phone
      : state.user.phone
    : "";

  const currentMeta = VIEW_META[activeView];

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      {/* Compact Single-Row Top Bar with 3-Bar Menu Toggle */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-800 bg-slate-950/95 backdrop-blur px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label={sidebarOpen ? "Hide navigation menu" : "Show navigation menu"}
            aria-expanded={sidebarOpen}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-slate-200 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setActiveView("overview")}
            className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            ConsentOS
          </button>

          <span className="hidden sm:inline text-slate-600 shrink-0">/</span>
          <span className="hidden sm:inline text-sm text-slate-300 truncate">
            {currentMeta.label}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {authUser ? (
            <div className="flex items-center gap-2">
              <span className="hidden md:inline text-xs font-mono text-slate-300 max-w-[180px] truncate">
                {authUser.email}
              </span>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-medium text-xs transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 text-slate-200 font-medium text-xs transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${busy === "reset" ? "animate-spin" : ""}`}
            />
            Reset Seed Data
          </button>
        </div>
      </header>

      {/* Workspace Body: Collapsible Side Menu + Dedicated View Canvas */}
      <div className="flex flex-1 min-h-0">
        <SidebarNav
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          activeView={activeView}
          onSelectView={setActiveView}
          state={state}
          role={role}
          onRoleChange={(r) => {
            setRole(r);
            if (r !== "regulator") setRawStorage(null);
          }}
          lang={lang}
          onToggleLang={() => setLang((l) => (l === "en" ? "kn" : "en"))}
          maskPii={maskPii}
          onToggleMask={() => {
            if (maskPii) {
              setOtpModal({
                purpose: "unmask",
                title: "2FA Required to Unmask PII",
              });
            } else {
              setMaskPii(true);
            }
          }}
        />

        <main className="flex-1 min-w-0 px-5 sm:px-8 py-6 max-w-[1280px] w-full mx-auto space-y-6">
          {/* View Heading */}
          <div className="space-y-1 border-b border-slate-800 pb-4 flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold tracking-tight text-white">
                {currentMeta.label}
              </h1>
              <p className="text-sm text-slate-400">
                {currentMeta.description}
              </p>
            </div>
            {state && activeView !== "overview" && (
              <div className="text-xs font-mono text-slate-400 whitespace-nowrap">
                {state.user.id} · {role}
              </div>
            )}
          </div>

          {/* Database Locked Alert (Honeypot Tripwire) */}
          {state?.security.db_locked && (
            <div className="rounded-xl border border-rose-500/60 bg-rose-950/50 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-rose-200">
                  <AlertOctagon className="w-4 h-4 text-rose-400 shrink-0" />
                  423 Locked — Database Sealed Due to Honeypot Tripwire
                </div>
                <p className="text-xs text-rose-100/80 font-mono">
                  {state.security.lock_reason}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRole("regulator");
                  setOtpModal({
                    purpose: "unlock_db",
                    title: "Regulator 2FA — Unlock Sealed Database",
                  });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs whitespace-nowrap"
              >
                <Unlock className="w-3.5 h-3.5" />
                Unlock via Regulator 2FA
              </button>
            </div>
          )}

          {/* Feedback Toast */}
          {toast && (
            <div
              className={`rounded-lg px-4 py-2.5 text-sm border flex items-center justify-between gap-3 ${
                toast.type === "ok"
                  ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-200"
                  : toast.type === "warn"
                  ? "bg-amber-500/10 border-amber-500/40 text-amber-200"
                  : "bg-rose-500/15 border-rose-500/50 text-rose-200"
              }`}
            >
              <span className="flex items-center gap-2">
                {toast.type === "ok" ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span>{toast.text}</span>
              </span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-xs opacity-75 hover:opacity-100 shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Dedicated View Content */}
          {loading && !state ? (
            <div className="py-16 text-center text-sm text-slate-400">
              Loading ConsentOS state...
            </div>
          ) : state ? (
            <>
              {activeView === "overview" && (
                <OverviewView
                  state={state}
                  role={role}
                  lang={lang}
                  searchInput={searchInput}
                  onSearchInputChange={setSearchInput}
                  onLookup={(q) => setActiveQuery(q)}
                  onSelectView={setActiveView}
                  displayEmail={displayEmail}
                  displayPhone={displayPhone}
                />
              )}

              {activeView === "shopping" && (
                <ShoppingAppView
                  state={state}
                  role={role}
                  lang={lang}
                  busy={busy}
                  displayEmail={displayEmail}
                  displayPhone={displayPhone}
                  actionLogs={actionLogs}
                  onSeedAction={handleSeedAction}
                />
              )}

              {activeView === "consent" && (
                <ConsentView
                  state={state}
                  lang={lang}
                  busy={busy}
                  onToggleConsent={handleToggleConsent}
                  onOpenGuardianModal={() => setGuardianModalOpen(true)}
                  onSwitchUser={switchUser}
                />
              )}

              {activeView === "audit" && (
                <AuditLogView
                  state={state}
                  busy={busy}
                  onVerifyChain={handleVerifyChain}
                  onSimulateTamper={handleSimulateTamper}
                />
              )}

              {activeView === "erasure" && (
                <ErasureView
                  state={state}
                  busy={busy}
                  retentionNotice={retentionNotice}
                  onDismissNotice={() => setRetentionNotice(null)}
                  onEraseNow={handleEraseNow}
                  onMinimize={handleMinimize}
                  onOperaSweep={handleOperaSweep}
                  onRetentionChange={handleRetentionChange}
                  onRetentionExpire={handleRetentionExpire}
                  onDownloadCert={downloadCert}
                />
              )}

              {activeView === "lineage" && (
                <LineageView
                  state={state}
                  displayEmail={displayEmail}
                  rawStorage={rawStorage}
                  onUnlockRaw={() => {
                    if (role !== "regulator") setRole("regulator");
                    setOtpModal({
                      purpose: "inspect_raw",
                      title: "Regulator 2FA — Inspect Raw 3-Layer Storage",
                    });
                  }}
                />
              )}

              {activeView === "breach" && (
                <BreachView
                  state={state}
                  busy={busy}
                  onHoneypotTrip={handleHoneypotTrip}
                  onSimulateBreach={handleSimulateBreach}
                />
              )}

              {activeView === "boundaries" && <BoundariesView state={state} />}
            </>
          ) : null}

          {/* Quiet Footer */}
          <footer className="pt-6 border-t border-slate-800/80 text-xs text-slate-500 space-y-1">
            <div className="font-medium text-amber-300/90">{MANDATORY_BADGE}</div>
            <div>{LIMITATION_TEXT}</div>
          </footer>
        </main>
      </div>

      {/* 2FA OTP Sandbox Modal */}
      {otpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-xl border border-amber-500/40 bg-slate-900 p-5 space-y-4">
            <div className="text-sm font-semibold text-white flex items-center gap-2">
              <ShieldOff className="w-4 h-4 text-amber-400" />
              {otpModal.title}
            </div>
            <p className="text-xs text-slate-300">
              Simulated 2FA challenge. Enter sandbox OTP:{" "}
              <code className="text-amber-300 font-mono font-bold">
                {SANDBOX_OTP_CODE}
              </code>
            </p>
            <input
              type="text"
              maxLength={6}
              value={otpInput}
              onChange={(e) => setOtpInput(e.target.value)}
              placeholder="123456"
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-center font-mono text-lg tracking-widest text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setOtpModal(null);
                  setOtpInput("");
                }}
                className="px-3.5 py-2 rounded-lg bg-slate-800 text-xs text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleOtpSubmit}
                className="px-4 py-2 rounded-lg bg-amber-500 text-slate-950 font-semibold text-xs"
              >
                Verify 2FA OTP
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DigiLocker Sandbox OAuth Modal */}
      {guardianModalOpen && state && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-indigo-500/40 bg-slate-900 p-5 space-y-4">
            <div className="text-sm font-semibold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-indigo-400" />
              DigiLocker Sandbox OAuth — Minor Guardian Verification
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-xs font-mono text-slate-300 space-y-1">
              <div>
                minor_user: {state.user.id} ({state.user.name}, Age{" "}
                {state.user.age})
              </div>
              <div>
                mock_oauth_token:{" "}
                <span className="text-teal-300">{SANDBOX_OAUTH_TOKEN}</span>
              </div>
            </div>
            <div className="text-xs text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
              Zero Aadhaar or government ID inputs — simulated OAuth redirect only.
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGuardianModalOpen(false)}
                className="px-3.5 py-2 rounded-lg bg-slate-800 text-xs text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleGuardianOAuth}
                disabled={busy === "guardian"}
                className="px-4 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-semibold text-xs"
              >
                Verify via DigiLocker Sandbox OAuth
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Supabase Auth Sign In / Create Account Modal */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(user, token) => {
          setAuthUser(user);
          setAuthToken(token);
          setToast({ type: "ok", text: `Signed in as ${user.email}.` });
        }}
      />
    </div>
  );
}
