import crypto from "crypto";
import {
  DRAFT_WATERMARK,
  LIMITATION_TEXT,
  MANDATORY_BADGE,
} from "@/lib/constants";
import { getSqlDb } from "@/lib/db/sql";

export interface BreachIncidentPayload {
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
  scoped_ai_context: {
    raw_pii_shared_with_ai: false;
    fields_seen_by_ai: string[];
    masked_sample_tokens: string[];
  };
}

function stripThink(text: string): string {
  return text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
}

async function generateScopedAiReport(scopedPayload: {
  incident_id: string;
  affected_count: number;
  fields_exposed: string[];
  fields_safe: string[];
  containment_action: string;
  actor_role: string;
}): Promise<string> {
  const fallback = [
    `[SCOPED AI REPORT — Least-Privilege Context | ${DRAFT_WATERMARK}]`,
    `Incident ID: ${scopedPayload.incident_id}`,
    `Root Cause: Automated rule engine detected unauthorized bulk read of ${scopedPayload.affected_count} records by non-admin actor role "${scopedPayload.actor_role}".`,
    `Blast Radius: Exposed fields = [${scopedPayload.fields_exposed.join(", ")}]. Protected/Unexposed fields = [${scopedPayload.fields_safe.join(", ")}].`,
    `Containment Applied: ${scopedPayload.containment_action}.`,
    `Recommended Actions: (1) Rotate API credentials, (2) Notify affected users via simple Email & SMS alerts, (3) Review DPDP Act Board notification timeline with legal counsel.`,
    `Guardrail Proof: Zero raw DB rows, unmasked emails/phones, passwords, or payment records were sent to the AI model.`,
  ].join("\n\n");

  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) return fallback;

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL?.trim() || "qwen/qwen3-14b",
        temperature: 0.2,
        max_tokens: 300,
        messages: [
          {
            role: "system",
            content:
              "You are a least-privilege security analyst. Using ONLY the anonymized metadata provided, write a concise 4-bullet incident analysis (root cause, scope, containment, next steps). Never claim legal compliance.",
          },
          { role: "user", content: JSON.stringify(scopedPayload) },
        ],
      }),
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return fallback;
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) return fallback;
    const cleaned = stripThink(raw);
    return cleaned.length > 40
      ? `[SCOPED AI REPORT | ${DRAFT_WATERMARK}]\n\n${cleaned}`
      : fallback;
  } catch {
    return fallback;
  }
}

export async function runBulkBreachSimulation(
  actor = "ext_marketing_sync"
): Promise<{
  exportedCount: number;
  incident: BreachIncidentPayload;
}> {
  const db = getSqlDb();
  const timestamp = new Date().toISOString();

  const users = db
    .prepare("SELECT id, user_key FROM users ORDER BY id ASC")
    .all() as Array<{ id: string; user_key: string }>;

  const userIds = users.map((u) => u.id);
  const fieldsExposed = ["name", "email", "phone"];
  const fieldsSafe = ["password", "payment_info"];

  db.prepare(
    `INSERT INTO access_logs (actor, role, endpoint, record_count, user_ids_json, fields_accessed, is_honeypot, timestamp)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    actor,
    "external_partner",
    "/api/breach/simulate",
    userIds.length,
    JSON.stringify(userIds),
    fieldsExposed.join(", "),
    timestamp
  );

  const incidentId = `INC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const containmentAction =
    "API token revoked & export endpoint throttled";

  // LEAST-PRIVILEGE AI PAYLOAD: Zero raw PII! Only counts, field names, masked tokens.
  const scopedAiContext = {
    raw_pii_shared_with_ai: false as const,
    fields_seen_by_ai: [
      "incident_id",
      "affected_count",
      "fields_exposed",
      "fields_safe",
      "containment_action",
    ],
    masked_sample_tokens: users
      .slice(0, 4)
      .map((u) => `tok_${u.user_key.slice(0, 6)}`),
  };

  const aiDetailedReport = await generateScopedAiReport({
    incident_id: incidentId,
    affected_count: userIds.length,
    fields_exposed: fieldsExposed,
    fields_safe: fieldsSafe,
    containment_action: containmentAction,
    actor_role: "external_partner",
  });

  const userEmailPreview = [
    `Subject: Important Security Update (${incidentId}) — ${DRAFT_WATERMARK}`,
    ``,
    `Hi Sunita (user_402),`,
    `What happened: We spotted an unauthorized bulk export by "${actor}" affecting ${userIds.length} accounts.`,
    `What leaked: Your name, email, and phone number.`,
    `What is safe: Your password and payment details were NOT exposed.`,
    `What we did: ${containmentAction}.`,
    `What to do: Ignore suspicious calls or links asking for OTPs.`,
    ``,
    `ಕನ್ನಡ: ನಿಮ್ಮ ಹೆಸರು, ಇಮೇಲ್ ಮತ್ತು ಫೋನ್ ಸಂಖ್ಯೆ ಬಹಿರಂಗವಾಗಿದೆ (${incidentId}). ಪಾಸ್‌ವರ್ಡ್ ಮತ್ತು ಪಾವತಿ ಮಾಹಿತಿ ಸುರಕ್ಷಿತವಾಗಿದೆ. ಅಪರಿಚಿತ ಕರೆಗಳಿಗೆ OTP ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.`,
    ``,
    `${MANDATORY_BADGE}. ${LIMITATION_TEXT}`,
  ].join("\n");

  // Keep SMS previews strictly under 160 chars
  const userSmsPreviewEn =
    `Alert(${incidentId}): Name/email/phone leaked in bulk export. Password & card SAFE. Access blocked. Don't share OTP.`;
  const userSmsPreviewKn =
    `ಎಚ್ಚರಿಕೆ(${incidentId}): ಹೆಸರು/ಇಮೇಲ್/ಫೋನ್ ಸೋರಿಕೆಯಾಗಿದೆ. ಪಾಸ್‌ವರ್ಡ್ ಸುರಕ್ಷಿತ. OTP ಹಂಚಿಕೊಳ್ಳಬೇಡಿ.`;

  const regulatorDraft: Record<string, unknown> = {
    watermark: DRAFT_WATERMARK,
    disclaimer: MANDATORY_BADGE,
    incident_id: incidentId,
    detected_at: timestamp,
    incident_type: "UNAUTHORIZED_BULK_PII_EXPORT",
    affected_count: userIds.length,
    affected_users_sample: userIds.slice(0, 10),
    includes_user_402: userIds.includes("user_402"),
    fields_exposed: fieldsExposed,
    fields_safe: fieldsSafe,
    containment_action: containmentAction,
    scoped_ai_guardrail: "Enabled — zero raw PII sent to AI",
    limitations: LIMITATION_TEXT,
  };

  db.prepare(
    `INSERT INTO incidents
     (id, detected_at, incident_type, affected_count, affected_users_json, fields_exposed, fields_safe, containment_action, ai_detailed_report, user_email_preview, user_sms_preview_en, user_sms_preview_kn, regulator_draft)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    incidentId,
    timestamp,
    "UNAUTHORIZED_BULK_PII_EXPORT",
    userIds.length,
    JSON.stringify(userIds),
    JSON.stringify(fieldsExposed),
    JSON.stringify(fieldsSafe),
    containmentAction,
    aiDetailedReport,
    userEmailPreview,
    userSmsPreviewEn,
    userSmsPreviewKn,
    JSON.stringify(regulatorDraft)
  );

  return {
    exportedCount: userIds.length,
    incident: {
      id: incidentId,
      detected_at: timestamp,
      incident_type: "UNAUTHORIZED_BULK_PII_EXPORT",
      affected_count: userIds.length,
      affected_users: userIds,
      fields_exposed: fieldsExposed,
      fields_safe: fieldsSafe,
      containment_action: containmentAction,
      ai_detailed_report: aiDetailedReport,
      user_email_preview: userEmailPreview,
      user_sms_preview_en: userSmsPreviewEn,
      user_sms_preview_kn: userSmsPreviewKn,
      regulator_draft: regulatorDraft,
      scoped_ai_context: scopedAiContext,
    },
  };
}
