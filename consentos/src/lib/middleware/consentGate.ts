import { getSqlDb, getSystemSecurityState } from "@/lib/db/sql";

export interface GateDecision {
  allowed: boolean;
  status: 200 | 403 | 423;
  reason?: string;
}

export function evaluateConsentGate(
  userId: string,
  field: string,
  purpose: string,
  actionLabel: string
): GateDecision {
  const security = getSystemSecurityState();
  if (security.db_locked) {
    return {
      allowed: false,
      status: 423,
      reason:
        "423 LOCKED — Database Sealed Due to Honeypot Tripwire. Unlock via Regulator 2FA.",
    };
  }

  const db = getSqlDb();

  const user = db
    .prepare("SELECT id, is_erased FROM users WHERE id = ?")
    .get(userId) as { id: string; is_erased: number } | undefined;

  const consent = db
    .prepare(
      `SELECT granted FROM consents
       WHERE user_id = ? AND field = ? AND purpose = ?`
    )
    .get(userId, field, purpose) as { granted: number } | undefined;

  const isErased = !user || user.is_erased === 1;
  const isGranted = consent?.granted === 1;

  if (isErased || !isGranted) {
    const reason = isErased
      ? `403 BLOCKED BY CONSENTOS: Subject ${userId} has been erased across all 3 layers.`
      : `403 BLOCKED BY CONSENTOS: Consent withdrawn for ${field} (${purpose}).`;

    db.prepare(
      `INSERT INTO blocked_attempts (user_id, action, field, purpose, reason, timestamp)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      userId,
      actionLabel,
      field,
      purpose,
      reason,
      new Date().toISOString()
    );

    return { allowed: false, status: 403, reason };
  }

  return { allowed: true, status: 200 };
}
