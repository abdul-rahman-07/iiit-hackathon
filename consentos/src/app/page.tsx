"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FileWarning,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Mail,
  MapPin,
  PhoneCall,
  RefreshCw,
  Search,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  ShoppingBag,
  Sparkles,
  Trash2,
  Unlock,
} from "lucide-react";
import {
  CONSENT_PAIRS,
  DRAFT_WATERMARK,
  LIMITATION_TEXT,
  MANDATORY_BADGE,
  SANDBOX_OAUTH_TOKEN,
  SANDBOX_OTP_CODE,
  TAGLINE,
} from "@/lib/constants";

type Lang = "en" | "kn";
type Role = "user" | "developer" | "regulator";
type TabId = "consent" | "erasure" | "breach";

interface ConsentItem {
  id: number;
  field: string;
  purpose: string;
  why_needed_en: string;
  why_needed_kn: string;
  is_essential: boolean;
  granted: boolean;
  updated_at: string;
}

interface ConsentLogRow {
  id: number;
  prev_hash: string;
  user_id: string;
  field: string;
  purpose: string;
  action: string;
  actor: string;
  timestamp: string;
  hash: string;
}

interface ErasureCert {
  certificate_id: string;
  user_id: string;
  trigger_type: string;
  layers_cleared: string[];
  residual_pii_count: number;
  fields_erased: string[];
  records_anonymised: {
    orders_anonymised_key?: string;
    orders_updated?: number;
    note?: string;
  };
  backup_tombstone_id?: string;
  hash_proof: string;
  badge: string;
  limitation_note: string;
  created_at: string;
}

interface IncidentRow {
  id: string;
  detected_at: string;
  incident_type: string;
  affected_count: number;
  affected_users: string[];
  fields_exposed: string[];
  fields_safe: string[];
  containment_action: string;
  ai_detailed_report: string;
  user_email_preview: string;
  user_sms_preview_en: string;
  user_sms_preview_kn: string;
  regulator_draft: Record<string, unknown>;
}

interface AccessLogRow {
  id: number;
  actor: string;
  role: string;
  endpoint: string;
  record_count: number;
  fields_accessed: string;
  is_honeypot: number;
  timestamp: string;
}

interface AppState {
  role: Role;
  badge: string;
  limitationText: string;
  assumptions: string[];
  security: {
    db_locked: boolean;
    lock_reason: string | null;
    locked_at: string | null;
  };
  stats: {
    totalUsers: number;
    erasedUsers: number;
    totalBlockedAttempts: number;
    totalIncidents: number;
    totalTombstones: number;
    totalLogEntries: number;
  };
  chainVerification: {
    valid: boolean;
    totalEntries: number;
    brokenAtId: number | null;
    reason?: string;
  };
  user: {
    id: string;
    user_key?: string;
    name: string;
    email: string;
    phone: string;
    address: string;
    masked_email: string;
    masked_phone: string;
    masked_address: string;
    age: number;
    is_minor: boolean;
    guardian_verified: boolean;
    guardian_token: string | null;
    last_active_at: string;
    retention_days: number;
    retention_expires_at: string;
    is_erased: boolean;
  };
  orders: Array<{
    id: string;
    user_id: string;
    product: string;
    amount: number;
    status: string;
  }>;
  layer2Profile: Record<string, unknown> | null;
  layer3Cache: Record<string, unknown> | null;
  consents: ConsentItem[];
  consentLogs: ConsentLogRow[];
  erasureHistory: ErasureCert[];
  tombstones: Array<{
    id: string;
    user_id: string;
    erased_at: string;
    rule_note: string;
  }>;
  accessLogs: AccessLogRow[];
  incidents: IncidentRow[];
}

interface ActionLog {
  id: string;
  status: number;
  badge: string;
  message: string;
  ts: string;
}

const ICONS: Record<string, typeof Mail> = {
  order_email: Mail,
  promo_email: Send,
  delivery_call: PhoneCall,
  location_trends: MapPin,
  third_party_share: Share2,
};

export default function ConsentOSPage() {
  const [role, setRole] = useState<Role>("user");
  const [lang, setLang] = useState<Lang>("en");
  const [tab, setTab] = useState<TabId>("consent");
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

  // Modals: 2FA OTP & DigiLocker Sandbox OAuth
  const [otpModal, setOtpModal] = useState<{
    purpose: "unmask" | "unlock_db" | "inspect_raw";
    title: string;
  } | null>(null);
  const [otpInput, setOtpInput] = useState("");
  const [guardianModalOpen, setGuardianModalOpen] = useState(false);
  const [rawStorage, setRawStorage] = useState<Record<string, unknown> | null>(
    null
  );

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
          text: `Tampered row #${data.tampered.tamperedRowId}. Chain verification now reports BROKEN!`,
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
          text: `GOVT_OAUTH_VERIFIED (${data.oauth_token}) logged in SHA-256 chain. Minor toggles unlocked!`,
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
      setToast({ type: "ok", text: "2FA Passed: PII unmasked for this session." });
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
          text: `3-Layer Erasure Complete! Residual PII: ${data.certificate.residual_pii_count} | Tombstone: ${data.certificate.backup_tombstone_id} | Cert: ${data.certificate.certificate_id}`,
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
          ? `Data Minimization Complete: Stripped optional fields (${data.fieldsRemoved.join(", ")}) for ${data.usersMinimized} user(s).`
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
          ? `Opera-Style 7-Day Sweep: Purged ${data.cachesPurged} stale session caches & trimmed ${data.profilesTrimmed} profiles.`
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
        text: `${data.badge} — Unlock via Regulator Role + 2FA (${SANDBOX_OTP_CODE}).`,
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
          text: `Bulk Leak Flagged (${data.incident.id}): ${data.exportedCount} users exposed. Scoped AI report, Email & SMS previews generated.`,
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

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950/95 backdrop-blur">
        <div className="bg-amber-500/15 border-b border-amber-500/30 px-4 py-1 text-[11px] text-amber-200">
          <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 font-semibold">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              {MANDATORY_BADGE}
            </span>
            <span className="font-mono px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300">
              {DRAFT_WATERMARK}
            </span>
          </div>
        </div>

        <div className="max-w-[1440px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold text-white">ConsentOS</h1>
                <span className="text-[11px] text-emerald-300 hidden sm:inline">
                  — {TAGLINE}
                </span>
              </div>
              <p className="text-[10px] text-slate-400">
                3-Layer Storage &bull; Honeypot Tripwire &bull; Scoped AI Breach Engine
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Role Switcher */}
            <div className="flex rounded-lg border border-slate-700 bg-slate-900 p-0.5 text-[11px]">
              {(["user", "developer", "regulator"] as Role[]).map((r) => (
                <button
                  key={r}
                  onClick={() => {
                    setRole(r);
                    if (r !== "regulator") setRawStorage(null);
                  }}
                  className={`px-2.5 py-1 rounded-md capitalize font-semibold transition ${
                    role === r
                      ? r === "regulator"
                        ? "bg-amber-500 text-slate-950"
                        : r === "developer"
                        ? "bg-sky-500 text-slate-950"
                        : "bg-emerald-500 text-slate-950"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>

            <button
              onClick={() => setLang((l) => (l === "en" ? "kn" : "en"))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-semibold text-sky-300"
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === "en" ? "EN / ಕನ್ನಡ" : "ಕನ್ನಡ / EN"}
            </button>

            <button
              onClick={() => {
                if (maskPii) {
                  setOtpModal({
                    purpose: "unmask",
                    title: "2FA Required to Unmask PII",
                  });
                } else {
                  setMaskPii(true);
                }
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-semibold text-slate-200"
            >
              {maskPii ? (
                <Eye className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <EyeOff className="w-3.5 h-3.5 text-emerald-400" />
              )}
              {maskPii ? "Unmask (2FA)" : "Mask PII"}
            </button>

            <button
              onClick={handleReset}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[11px]"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${busy === "reset" ? "animate-spin" : ""}`}
              />
              Reset Seed Data
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 py-4 space-y-4">
        {/* Database Locked Alert Banner (Honeypot Tripwire) */}
        {state?.security.db_locked && (
          <div className="rounded-xl border-2 border-rose-500 bg-rose-950/60 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-rose-200">
                <AlertOctagon className="w-5 h-5 text-rose-400" />
                423 LOCKED — Database Sealed Due to Honeypot Tripwire
              </div>
              <p className="text-xs text-rose-100/80 font-mono">
                {state.security.lock_reason}
              </p>
            </div>
            <button
              onClick={() => {
                setRole("regulator");
                setOtpModal({
                  purpose: "unlock_db",
                  title: "Regulator 2FA — Unlock Sealed Database",
                });
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs"
            >
              <Unlock className="w-4 h-4" />
              Unlock via Regulator 2FA
            </button>
          </div>
        )}

        {/* Short & Effective Collection Notice Banner */}
        <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 px-4 py-2.5 text-xs text-sky-100 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong>
              {lang === "en" ? "Collection Notice:" : "ಮಾಹಿತಿ ಸಂಗ್ರಹಣಾ ಸೂಚನೆ:"}
            </strong>{" "}
            {lang === "en"
              ? "We collect only your email, phone, address, and optional location to deliver dress orders. You can withdraw optional consent or erase all 3 storage layers anytime."
              : "ನಿಮ್ಮ ಉಡುಪಿನ ಆರ್ಡರ್‌ಗಳನ್ನು ತಲುಪಿಸಲು ಇಮೇಲ್, ಫೋನ್, ವಿಳಾಸ ಮತ್ತು ಐಚ್ಛಿಕ ಸ್ಥಳವನ್ನು ಮಾತ್ರ ಸಂಗ್ರಹಿಸಲಾಗುತ್ತದೆ. ನೀವು ಯಾವಾಗ ಬೇಕಾದರೂ ಸಮ್ಮತಿ ಹಿಂಪಡೆಯಬಹುದು ಅಥವಾ ಡೇಟಾ ಅಳಿಸಬಹುದು."}
          </span>
          <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-sky-500/15 border border-sky-500/30 text-sky-300">
            Role: {role.toUpperCase()}
          </span>
        </div>

        {/* Search Bar + Quick User Switch */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setActiveQuery(searchInput.trim() || "user_402");
          }}
          className="flex flex-wrap gap-2 items-center"
        >
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder={
                role === "user"
                  ? "Search by User ID (e.g., user_402)..."
                  : "Search by User ID or SHA-256 user_key..."
              }
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs font-mono text-white"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold border border-slate-700"
          >
            Lookup
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchInput("user_402");
              setActiveQuery("user_402");
            }}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-mono text-emerald-300"
          >
            user_402 (Sunita)
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchInput("user_405");
              setActiveQuery("user_405");
              setTab("consent");
            }}
            className="px-3 py-2 rounded-lg bg-indigo-950/60 border border-indigo-500/40 text-[11px] font-mono text-indigo-300"
          >
            user_405 (Aarav, 14)
          </button>
          {(role === "developer" || role === "regulator") &&
            state?.user.user_key && (
              <span className="text-[11px] font-mono px-2.5 py-2 rounded-lg bg-sky-950/50 border border-sky-500/40 text-sky-300">
                user_key: {state.user.user_key}
              </span>
            )}
        </form>

        {toast && (
          <div
            className={`rounded-lg px-3.5 py-2 text-xs border flex items-center gap-2 ${
              toast.type === "ok"
                ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-200"
                : toast.type === "warn"
                ? "bg-amber-500/10 border-amber-500/40 text-amber-200"
                : "bg-rose-500/15 border-rose-500/50 text-rose-200"
            }`}
          >
            {toast.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* Top Summary KPI Strip */}
        {state && (
          <section className="grid grid-cols-2 md:grid-cols-6 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="text-[10px] text-slate-400">Subject</div>
              <div className="font-bold text-white truncate">
                {state.user.name}
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                {state.user.id} &bull; Age {state.user.age}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="text-[10px] text-slate-400">DB Security</div>
              <div
                className={`font-bold ${
                  state.security.db_locked ? "text-rose-400" : "text-emerald-400"
                }`}
              >
                {state.security.db_locked ? "423 LOCKED" : "OPEN"}
              </div>
              <div className="text-[10px] text-slate-500">Honeypot guard</div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="text-[10px] text-slate-400">Hash Chain</div>
              <div
                className={`font-bold ${
                  state.chainVerification.valid
                    ? "text-emerald-400"
                    : "text-rose-400"
                }`}
              >
                {state.chainVerification.valid ? "VALID" : "BROKEN"}
              </div>
              <div className="text-[10px] font-mono text-slate-500">
                {state.chainVerification.totalEntries} blocks
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="text-[10px] text-slate-400">Blocked (403)</div>
              <div className="font-bold text-amber-400 text-base">
                {state.stats.totalBlockedAttempts}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="text-[10px] text-slate-400">Tombstones</div>
              <div className="font-bold text-purple-400 text-base">
                {state.stats.totalTombstones}
              </div>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
              <div className="text-[10px] text-slate-400">Incidents</div>
              <div className="font-bold text-rose-400 text-base">
                {state.stats.totalIncidents}
              </div>
            </div>
          </section>
        )}

        {retentionNotice && (
          <div className="rounded-xl border border-amber-500/50 bg-amber-950/35 p-3.5 text-xs text-amber-100 flex justify-between gap-3">
            <div>
              <strong className="text-amber-300">{retentionNotice.title}:</strong>{" "}
              {retentionNotice.body}{" "}
              <span className="font-mono">({retentionNotice.certId})</span>
            </div>
            <button
              onClick={() => setRetentionNotice(null)}
              className="text-amber-300 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading && !state ? (
          <div className="p-12 text-center text-sm text-slate-400">
            Loading 3-layer ConsentOS state...
          </div>
        ) : state ? (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            {/* LEFT PANEL: Seed Shopping App */}
            <aside className="xl:col-span-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-4 h-4 text-sky-400" />
                  <h2 className="text-sm font-bold text-white">
                    Seed Shopping App
                  </h2>
                </div>
                <span className="text-[10px] font-mono text-sky-300">
                  {state.user.id}
                </span>
              </div>

              <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-xs font-mono space-y-0.5">
                <div className="text-white font-sans font-semibold">
                  {state.user.name}
                </div>
                <div className="text-slate-300">email: {displayEmail}</div>
                <div className="text-slate-300">phone: {displayPhone}</div>
                <div className="text-[10px] text-slate-500 pt-1">
                  {role === "user"
                    ? "user_key: [HIDDEN IN USER VIEW]"
                    : `user_key: ${state.user.user_key}`}
                </div>
              </div>

              <div className="space-y-2">
                {CONSENT_PAIRS.map((pair) => {
                  const Icon = ICONS[pair.seedActionKey] ?? Send;
                  const consent = state.consents.find(
                    (c) => c.field === pair.field && c.purpose === pair.purpose
                  );
                  const active =
                    Boolean(consent?.granted) &&
                    !state.user.is_erased &&
                    !state.security.db_locked;
                  return (
                    <button
                      key={pair.seedActionKey}
                      onClick={() => handleSeedAction(pair)}
                      disabled={busy !== null}
                      className="w-full text-left rounded-xl border border-slate-800 bg-slate-950 hover:border-sky-500/50 p-2.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <Icon className="w-4 h-4 text-sky-400 shrink-0" />
                        <span className="truncate font-semibold text-white">
                          {lang === "en"
                            ? pair.actionButtonEn
                            : pair.actionButtonKn}
                        </span>
                      </span>
                      <span
                        className={`text-[9px] font-mono px-1.5 py-0.5 rounded border shrink-0 ${
                          active
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                            : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                        }`}
                      >
                        {state.security.db_locked
                          ? "LOCKED"
                          : active
                          ? "ALLOW"
                          : "BLOCK"}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-slate-800 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-400">
                  Live Middleware Responses
                </div>
                {actionLogs.length === 0 ? (
                  <div className="text-[11px] text-slate-500 p-3 border border-dashed border-slate-800 rounded-lg text-center">
                    Click an action above to test live 200 / 403 / 423 gating.
                  </div>
                ) : (
                  <div className="space-y-1.5 max-h-60 overflow-y-auto">
                    {actionLogs.map((l) => (
                      <div
                        key={l.id}
                        className={`rounded-lg border p-2 text-[11px] ${
                          l.status === 200
                            ? "border-emerald-500/40 bg-emerald-950/20 text-emerald-200"
                            : "border-rose-500/40 bg-rose-950/25 text-rose-200"
                        }`}
                      >
                        <div className="font-mono font-bold flex justify-between">
                          <span>{l.badge}</span>
                          <span className="text-[10px] text-slate-400">
                            {l.ts}
                          </span>
                        </div>
                        <div className="text-slate-200 mt-0.5">{l.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </aside>

            {/* RIGHT PANEL: 3-Tab Governance Dashboard */}
            <section className="xl:col-span-8 space-y-4">
              <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-2.5">
                {[
                  { id: "consent" as const, label: "1. Consent & Hash Log", icon: KeyRound },
                  { id: "erasure" as const, label: "2. Lineage, Erasure & Sweeps", icon: Trash2 },
                  { id: "breach" as const, label: "3. Honeypot & Scoped AI Breach", icon: ShieldAlert },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setTab(t.id)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border ${
                        tab === t.id
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                          : "bg-slate-900 text-slate-400 border-slate-800 hover:text-white"
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {/* TAB 1: CONSENT & HASH LOG */}
              {tab === "consent" && (
                <div className="space-y-4">
                  {state.user.is_minor && !state.user.guardian_verified && (
                    <div className="rounded-xl border border-indigo-500/50 bg-indigo-950/35 p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5 max-w-md">
                        <div className="text-xs font-bold text-indigo-200 flex items-center gap-1.5">
                          <Lock className="w-4 h-4 text-indigo-400" />
                          Minor Protection Active (Under 18) — {state.user.id}, Age {state.user.age}
                        </div>
                        <p className="text-[11px] text-indigo-100/80">
                          No Aadhaar or Govt ID input fields. Use DigiLocker Sandbox OAuth to verify guardian consent and unlock toggles.
                        </p>
                      </div>
                      <button
                        onClick={() => setGuardianModalOpen(true)}
                        className="px-3.5 py-2 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold"
                      >
                        Verify Guardian via DigiLocker (Sandbox OAuth)
                      </button>
                    </div>
                  )}

                  {state.user.is_minor && state.user.guardian_verified && (
                    <div className="rounded-xl border border-teal-500/40 bg-teal-950/25 px-3.5 py-2 text-xs text-teal-200 flex justify-between items-center">
                      <span>Guardian Verified (GOVT_OAUTH_VERIFIED)</span>
                      <span className="font-mono text-teal-300">
                        {state.user.guardian_token || SANDBOX_OAUTH_TOKEN}
                      </span>
                    </div>
                  )}

                  <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
                    <div className="flex flex-wrap justify-between gap-2">
                      <h3 className="text-sm font-bold text-white">
                        Purpose-Specific Consent (No Bundled Consent)
                      </h3>
                      <div className="flex gap-2">
                        <button
                          onClick={handleVerifyChain}
                          className="px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-300 text-[11px] font-semibold"
                        >
                          Verify Chain
                        </button>
                        <button
                          onClick={handleSimulateTamper}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-semibold"
                        >
                          Simulate Tamper
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {state.consents.map((item) => {
                        const meta = CONSENT_PAIRS.find(
                          (p) =>
                            p.field === item.field && p.purpose === item.purpose
                        );
                        const locked =
                          state.user.is_minor && !state.user.guardian_verified;
                        return (
                          <div
                            key={item.id}
                            className="rounded-xl bg-slate-950 border border-slate-800 p-3 flex items-center justify-between gap-3"
                          >
                            <div className="space-y-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs font-bold text-white">
                                  {lang === "en" ? meta?.labelEn : meta?.labelKn}
                                </span>
                                <span
                                  className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                                    item.is_essential
                                      ? "bg-sky-500/20 text-sky-300"
                                      : "bg-slate-800 text-slate-400"
                                  }`}
                                >
                                  {item.is_essential ? "ESSENTIAL" : "OPTIONAL"}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400">
                                {lang === "en"
                                  ? item.why_needed_en
                                  : item.why_needed_kn}
                              </p>
                              <div className="text-[10px] font-mono text-slate-500">
                                {item.field} → {item.purpose}
                              </div>
                            </div>
                            <button
                              onClick={() => handleToggleConsent(item)}
                              disabled={busy !== null || locked}
                              className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[10px] font-mono font-bold border disabled:opacity-40 ${
                                locked
                                  ? "bg-indigo-500/15 text-indigo-300 border-indigo-500/40"
                                  : item.granted
                                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                                  : "bg-rose-500/20 text-rose-300 border-rose-500/40"
                              }`}
                            >
                              {locked
                                ? "LOCKED"
                                : item.granted
                                ? "GRANTED"
                                : "WITHDRAWN"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Hash Chain Table */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-2">
                    <div className="flex flex-wrap justify-between items-center text-xs">
                      <span className="font-bold text-white">
                        SHA-256 Hash-Chained Audit Log (`consent_logs`)
                      </span>
                      <span
                        className={`font-mono ${
                          state.chainVerification.valid
                            ? "text-emerald-400"
                            : "text-rose-400"
                        }`}
                      >
                        {state.chainVerification.valid
                          ? `VALID (${state.chainVerification.totalEntries})`
                          : `BROKEN @ #${state.chainVerification.brokenAtId}`}
                      </span>
                    </div>
                    <div className="overflow-x-auto max-h-64 overflow-y-auto">
                      <table className="w-full text-left text-[11px] font-mono">
                        <thead className="text-slate-400 border-b border-slate-800">
                          <tr>
                            <th className="py-1.5 pr-2">ID</th>
                            <th className="py-1.5 pr-2">User</th>
                            <th className="py-1.5 pr-2">Action</th>
                            <th className="py-1.5 pr-2">Actor</th>
                            <th className="py-1.5">Hash</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {state.consentLogs.map((r) => (
                            <tr key={r.id}>
                              <td className="py-1.5 pr-2 text-slate-500">
                                #{r.id}
                              </td>
                              <td className="py-1.5 pr-2">{r.user_id}</td>
                              <td className="py-1.5 pr-2 text-sky-300">
                                {r.action}
                              </td>
                              <td className="py-1.5 pr-2 text-slate-400">
                                {r.actor}
                              </td>
                              <td className="py-1.5 text-emerald-300">
                                {r.hash.slice(0, 12)}…
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: 3-LAYER LINEAGE, ERASURE, MINIMIZATION & RETENTION */}
              {tab === "erasure" && (
                <div className="space-y-4">
                  {/* Action Buttons */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={handleEraseNow}
                        disabled={busy !== null}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold"
                      >
                        <Trash2 className="w-4 h-4" />
                        Erase My Data Now (3 Layers)
                      </button>
                      <button
                        onClick={handleMinimize}
                        disabled={busy !== null}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 text-xs font-bold"
                      >
                        <Sparkles className="w-4 h-4" />
                        Purge Unnecessary Data
                      </button>
                      <button
                        onClick={handleOperaSweep}
                        disabled={busy !== null}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-200 text-xs font-bold"
                      >
                        <Clock className="w-4 h-4" />
                        Run Opera-Style 7-Day Sweep
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs pt-2 border-t border-slate-800">
                      <span className="text-slate-400">
                        Retention Period:
                      </span>
                      {([7, 30, 90] as const).map((d) => (
                        <button
                          key={d}
                          onClick={() => handleRetentionChange(d)}
                          className={`px-2.5 py-1 rounded font-mono border ${
                            state.user.retention_days === d
                              ? "bg-purple-500/30 border-purple-400 text-purple-200"
                              : "bg-slate-950 border-slate-700 text-slate-400"
                          }`}
                        >
                          {d} Days
                        </button>
                      ))}
                      <button
                        onClick={handleRetentionExpire}
                        disabled={busy !== null}
                        className="ml-auto px-3 py-1 rounded-lg bg-purple-500 hover:bg-purple-400 text-white font-bold"
                      >
                        Simulate Retention Period Expiry
                      </button>
                    </div>
                  </div>

                  {/* 3-Layer Visual Lineage */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-[11px] font-mono">
                    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-1.5">
                      <div className="font-sans font-bold text-white flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5 text-emerald-400" />
                        Layer 1: SQL (`consentos.db`)
                      </div>
                      <div className="text-slate-300">
                        name: {state.user.name}
                      </div>
                      <div className="text-slate-300">
                        email: {displayEmail}
                      </div>
                      <div className="text-purple-300">
                        orders: {state.orders.length} ({state.orders[0]?.user_id})
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-1.5">
                      <div className="font-sans font-bold text-white flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-sky-400" />
                        Layer 2: `profile_store.json`
                      </div>
                      <div className="text-sky-200">
                        {state.layer2Profile
                          ? "ACTIVE PROFILE OBJECT"
                          : "DELETED / PURGED"}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 space-y-1.5">
                      <div className="font-sans font-bold text-white flex items-center gap-1.5">
                        <Cpu className="w-3.5 h-3.5 text-amber-400" />
                        Layer 3: `session_cache.json`
                      </div>
                      <div className="text-amber-200">
                        {state.layer3Cache ? "ACTIVE CACHE" : "PURGED"}
                      </div>
                    </div>
                  </div>

                  {/* Regulator-Only Raw DB Gate */}
                  <div className="rounded-2xl border border-amber-500/30 bg-slate-900/70 p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                        <FileJson className="w-4 h-4" />
                        Regulator-Only Raw Database Inspector (3 Layers)
                      </div>
                      <button
                        onClick={() => {
                          if (role !== "regulator") {
                            setRole("regulator");
                          }
                          setOtpModal({
                            purpose: "inspect_raw",
                            title: "Regulator 2FA — Inspect Raw 3-Layer Storage",
                          });
                        }}
                        className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px]"
                      >
                        {rawStorage ? "Refresh (2FA)" : "Unlock Raw DB (Regulator 2FA)"}
                      </button>
                    </div>
                    {rawStorage ? (
                      <pre className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-[10px] font-mono text-emerald-200 overflow-x-auto max-h-64">
                        {JSON.stringify(rawStorage, null, 2)}
                      </pre>
                    ) : (
                      <div className="text-[11px] text-slate-400">
                        Locked by default. Switch to Regulator Role and complete 2FA (sandbox OTP: {SANDBOX_OTP_CODE}) for read-only audit access.
                      </div>
                    )}
                  </div>

                  {/* Erasure Certificates */}
                  {state.erasureHistory.map((cert) => (
                    <div
                      key={cert.certificate_id}
                      className="rounded-2xl border border-purple-500/40 bg-slate-900/80 p-4 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <div className="font-bold text-white">
                          {cert.certificate_id} ({cert.trigger_type}) &bull;{" "}
                          <span className="text-emerald-300 font-mono">
                            {cert.residual_pii_count} PII Records Remaining
                          </span>
                        </div>
                        <button
                          onClick={() => downloadCert(cert)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-white text-[11px]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Download
                        </button>
                      </div>
                      <div className="font-mono text-[11px] text-purple-300">
                        Tombstone: {cert.backup_tombstone_id} &bull; Orders:{" "}
                        {cert.records_anonymised.orders_anonymised_key}
                      </div>
                      <div className="font-mono text-[10px] text-slate-400 break-all">
                        hash_proof: {cert.hash_proof}
                      </div>
                      <div className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded p-2">
                        {cert.limitation_note}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* TAB 3: HONEYPOT & SCOPED AI BREACH */}
              {tab === "breach" && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-rose-500/40 bg-rose-950/20 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-bold text-rose-200">
                        Honeypot Tripwire &amp; Scoped AI Breach Analyzer
                      </div>
                      <p className="text-xs text-rose-100/75">
                        Fake endpoint seals real DB (`423 LOCKED`). AI analyzer only receives anonymized counts &amp; field names.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={handleHoneypotTrip}
                        disabled={busy !== null}
                        className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold"
                      >
                        Simulate Attacker Calling Fake API
                      </button>
                      <button
                        onClick={handleSimulateBreach}
                        disabled={busy !== null}
                        className="px-3.5 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold"
                      >
                        Simulate Bulk Leak (120 Users)
                      </button>
                    </div>
                  </div>

                  {state.incidents.map((inc) => (
                    <div
                      key={inc.id}
                      className="rounded-2xl border border-rose-500/40 bg-slate-900/80 p-4 space-y-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                        <div className="font-bold text-white">
                          {inc.id} — {inc.incident_type} ({inc.affected_count}{" "}
                          users)
                        </div>
                        <div className="flex gap-1.5 font-mono text-[10px]">
                          <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                            Scoped AI Context (Zero Raw PII)
                          </span>
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                            {DRAFT_WATERMARK}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                        <div className="font-bold text-sky-300 mb-1">
                          1. Detailed AI Incident Analysis Report
                        </div>
                        <pre className="whitespace-pre-wrap font-sans text-slate-300 text-[11px]">
                          {inc.ai_detailed_report}
                        </pre>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="rounded-xl bg-slate-950 border border-slate-800 p-3">
                          <div className="font-bold text-emerald-300 mb-1">
                            2. Short Email Preview (EN / KN)
                          </div>
                          <pre className="whitespace-pre-wrap font-sans text-slate-300 text-[11px]">
                            {inc.user_email_preview}
                          </pre>
                        </div>
                        <div className="rounded-xl bg-slate-950 border border-slate-800 p-3 space-y-2">
                          <div className="font-bold text-amber-300">
                            3. Short SMS Preview (&lt;160 chars)
                          </div>
                          <div className="p-2 rounded bg-slate-900 border border-slate-800 text-[11px]">
                            <strong className="text-sky-300">EN:</strong>{" "}
                            {inc.user_sms_preview_en}{" "}
                            <span className="text-slate-500 font-mono">
                              ({inc.user_sms_preview_en.length} chars)
                            </span>
                          </div>
                          <div className="p-2 rounded bg-slate-900 border border-slate-800 text-[11px]">
                            <strong className="text-amber-300">KN:</strong>{" "}
                            {inc.user_sms_preview_kn}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-xl bg-slate-950 border border-amber-500/30 p-3">
                        <div className="font-bold text-amber-300 mb-1">
                          4. Regulator Incident Draft ({DRAFT_WATERMARK})
                        </div>
                        <pre className="overflow-x-auto text-[10px] font-mono text-slate-300 max-h-48">
                          {JSON.stringify(inc.regulator_draft, null, 2)}
                        </pre>
                      </div>
                    </div>
                  ))}

                  {/* Access Logs */}
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-2">
                    <h4 className="text-xs font-bold text-white">
                      Access &amp; Honeypot Logs (`access_logs`)
                    </h4>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11px] font-mono">
                        <thead className="text-slate-400 border-b border-slate-800">
                          <tr>
                            <th className="py-1 pr-2">Actor</th>
                            <th className="py-1 pr-2">Endpoint</th>
                            <th className="py-1 pr-2">Count</th>
                            <th className="py-1">Type</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/70">
                          {state.accessLogs.map((l) => (
                            <tr
                              key={l.id}
                              className={
                                l.is_honeypot === 1
                                  ? "bg-rose-950/40 text-rose-200"
                                  : "text-slate-300"
                              }
                            >
                              <td className="py-1 pr-2">{l.actor}</td>
                              <td className="py-1 pr-2">{l.endpoint}</td>
                              <td className="py-1 pr-2">{l.record_count}</td>
                              <td className="py-1">
                                {l.is_honeypot === 1 ? "HONEYPOT" : "BULK"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        ) : null}

        {/* Assumptions & System Boundaries Card */}
        {state && (
          <section className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-2">
            <h3 className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
              <FileWarning className="w-4 h-4" />
              Assumptions &amp; System Boundaries ({MANDATORY_BADGE})
            </h3>
            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-slate-300 list-disc pl-4">
              {state.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </section>
        )}
      </main>

      {/* 2FA OTP Sandbox Modal */}
      {otpModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-amber-500/50 bg-slate-900 p-5 space-y-4">
            <div className="text-sm font-bold text-white flex items-center gap-2">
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
                onClick={() => {
                  setOtpModal(null);
                  setOtpInput("");
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={handleOtpSubmit}
                className="px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs"
              >
                Verify 2FA OTP
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DigiLocker Sandbox OAuth Modal (NO Govt ID or Aadhaar inputs) */}
      {guardianModalOpen && state && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-indigo-500/50 bg-slate-900 p-5 space-y-4">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-indigo-400" />
              DigiLocker Sandbox OAuth — Minor Guardian Verification
            </div>
            <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 text-xs font-mono text-slate-300 space-y-1">
              <div>minor_user: {state.user.id} ({state.user.name}, Age {state.user.age})</div>
              <div>mock_oauth_token: <span className="text-teal-300">{SANDBOX_OAUTH_TOKEN}</span></div>
            </div>
            <div className="text-[11px] text-amber-200 bg-amber-500/10 border border-amber-500/30 rounded p-2.5">
              Zero Aadhaar/Govt ID inputs — simulated OAuth redirect only.
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setGuardianModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={handleGuardianOAuth}
                disabled={busy === "guardian"}
                className="px-4 py-1.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white font-bold text-xs"
              >
                Verify via DigiLocker Sandbox OAuth
              </button>
            </div>
          </div>
        </div>
      )}

      <footer className="mt-auto border-t border-slate-800 bg-slate-950 px-4 py-3 text-[11px] text-slate-400">
        <div className="max-w-[1440px] mx-auto flex flex-col gap-1">
          <div className="font-semibold text-amber-300">{MANDATORY_BADGE}</div>
          <div>{LIMITATION_TEXT}</div>
        </div>
      </footer>
    </div>
  );
}
