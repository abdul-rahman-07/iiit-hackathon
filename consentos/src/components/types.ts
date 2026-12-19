export type Lang = "en" | "kn";
export type Role = "user" | "developer" | "regulator";

export type ViewId =
  | "overview"
  | "shopping"
  | "consent"
  | "audit"
  | "erasure"
  | "lineage"
  | "breach"
  | "boundaries";

export interface ConsentItem {
  id: number;
  field: string;
  purpose: string;
  why_needed_en: string;
  why_needed_kn: string;
  is_essential: boolean;
  granted: boolean;
  updated_at: string;
}

export interface ConsentLogRow {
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

export interface ErasureCert {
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

export interface IncidentRow {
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

export interface AccessLogRow {
  id: number;
  actor: string;
  role: string;
  endpoint: string;
  record_count: number;
  fields_accessed: string;
  is_honeypot: number;
  timestamp: string;
}

export interface AppState {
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

export interface ActionLog {
  id: string;
  status: number;
  badge: string;
  message: string;
  ts: string;
}

export const VIEW_META: Record<
  ViewId,
  { label: string; shortLabel: string; description: string }
> = {
  overview: {
    label: "Overview",
    shortLabel: "Overview",
    description: "Subject summary, metrics, and quick access to every module.",
  },
  shopping: {
    label: "Shopping App",
    shortLabel: "Shopping App",
    description: "Test live consent-gated outbound actions and inspect 200, 403, and 423 responses.",
  },
  consent: {
    label: "Consent Controls",
    shortLabel: "Consent Controls",
    description: "Manage purpose-specific permissions and minor guardian verification.",
  },
  audit: {
    label: "Hash Audit Log",
    shortLabel: "Hash Audit Log",
    description: "Verify the tamper-evident SHA-256 chain and simulate log tampering.",
  },
  erasure: {
    label: "Erasure & Retention",
    shortLabel: "Erasure & Retention",
    description: "Run 3-layer erasure, data minimization, 7-day sweeps, and retention expiry.",
  },
  lineage: {
    label: "Data Lineage & Inspector",
    shortLabel: "Data Lineage",
    description: "Inspect storage layers, backup tombstones, and regulator-only raw records.",
  },
  breach: {
    label: "Honeypot & Breach",
    shortLabel: "Honeypot & Breach",
    description: "Trigger decoy endpoint lockdowns, bulk leak simulations, and draft incident reports.",
  },
  boundaries: {
    label: "Assumptions & Boundaries",
    shortLabel: "Boundaries",
    description: "Guidance-only disclaimer, limitations, and operational scope.",
  },
};
