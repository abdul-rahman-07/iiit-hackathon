import crypto from "crypto";
import {
  CONSENT_PAIRS,
  LIMITATION_TEXT,
  MANDATORY_BADGE,
} from "@/lib/constants";
import { appendConsentLog } from "@/lib/crypto/hashChain";
import {
  deleteProfileByUserId,
  readProfileStore,
  writeProfileStore,
} from "@/lib/db/profileStore";
import {
  deleteCacheByUserId,
  readSessionCache,
  writeSessionCache,
} from "@/lib/db/sessionCache";
import { getSqlDb } from "@/lib/db/sql";

export interface ErasureCertificatePayload {
  certificate_id: string;
  user_id: string;
  trigger_type: "ON_DEMAND" | "RETENTION_EXPIRY";
  layers_cleared: string[];
  residual_pii_count: number;
  fields_erased: string[];
  records_anonymised: {
    orders_anonymised_key: string;
    orders_updated: number;
    retained_fields: string[];
    note: string;
  };
  backup_tombstone_id: string;
  hash_proof: string;
  badge: string;
  limitation_note: string;
  created_at: string;
}

export function runThreeLayerErasure(
  userId: string,
  triggerType: "ON_DEMAND" | "RETENTION_EXPIRY"
): ErasureCertificatePayload {
  const db = getSqlDb();
  const user = db
    .prepare("SELECT id, is_erased FROM users WHERE id = ?")
    .get(userId) as { id: string; is_erased: number } | undefined;

  if (!user) throw new Error(`User not found: ${userId}`);

  const timestamp = new Date().toISOString();
  const certificateId = `CERT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const tombstoneId = `TOMB-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const anonymisedKey = `ERASED_${userId}`;

  const layersCleared = [
    "Layer 1 — SQL Database (data/consentos.db: users overwritten [ERASED], orders anonymised)",
    "Layer 2 — Secondary Profile Store (data/profile_store.json: tracking object deleted)",
    "Layer 3 — Session & API Cache (data/session_cache.json: cached email/phone/recs purged)",
  ];

  const fieldsErased = [
    "name",
    "email",
    "phone",
    "address",
    "location_history",
    "preferences",
    "device_info",
    "marketing_tags",
    "cached_email",
    "cached_phone",
    "cached_recommendations",
  ];

  let ordersUpdated = 0;

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE users
       SET name = '[ERASED]',
           email = '[ERASED]',
           phone = '[ERASED]',
           address = '[ERASED]',
           is_erased = 1
       WHERE id = ?`
    ).run(userId);

    ordersUpdated = db
      .prepare("UPDATE orders SET user_id = ? WHERE user_id = ?")
      .run(anonymisedKey, userId).changes;

    db.prepare(
      "UPDATE consents SET granted = 0, updated_at = ? WHERE user_id = ?"
    ).run(timestamp, userId);

    db.prepare(
      `INSERT INTO backup_tombstones (id, user_id, erased_at, rule_note)
       VALUES (?, ?, ?, ?)`
    ).run(
      tombstoneId,
      userId,
      timestamp,
      "DPDP Backup Tombstone: If an older backup is restored, re-run tombstone sweep to keep this subject erased."
    );
  });

  tx();

  // Layer 2 & Layer 3 physical purge
  deleteProfileByUserId(userId);
  deleteCacheByUserId(userId);

  // Append erasure auto-withdraw entries to SHA-256 chain
  const actor =
    triggerType === "RETENTION_EXPIRY"
      ? "retention_scheduler"
      : "erasure_engine";
  for (const pair of CONSENT_PAIRS) {
    appendConsentLog(
      userId,
      pair.field,
      pair.purpose,
      "ERASED_AUTO_WITHDRAW",
      actor,
      timestamp
    );
  }

  // Post-erasure residual PII verification across all 3 layers
  const userCheck = db
    .prepare(
      "SELECT name, email, phone, address FROM users WHERE id = ?"
    )
    .get(userId) as {
    name: string;
    email: string;
    phone: string;
    address: string;
  };
  let residualPiiCount = 0;
  if (userCheck.name !== "[ERASED]") residualPiiCount++;
  if (userCheck.email !== "[ERASED]") residualPiiCount++;
  if (userCheck.phone !== "[ERASED]") residualPiiCount++;
  if (userCheck.address !== "[ERASED]") residualPiiCount++;
  if (userId in readProfileStore()) residualPiiCount++;
  if (userId in readSessionCache()) residualPiiCount++;

  const recordsAnonymised = {
    orders_anonymised_key: anonymisedKey,
    orders_updated: ordersUpdated,
    retained_fields: ["id", "product", "amount", "status"],
    note: "Order ledger preserved with anonymised reference key for financial integrity.",
  };

  const hashProof = crypto
    .createHash("sha256")
    .update(
      `${certificateId}${tombstoneId}${userId}${triggerType}${timestamp}3_LAYERS_RESIDUAL_${residualPiiCount}`
    )
    .digest("hex");

  db.prepare(
    `INSERT INTO erasure_history
     (certificate_id, user_id, trigger_type, layers_cleared, residual_pii_count, fields_erased, records_anonymised, backup_tombstone_id, hash_proof, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    certificateId,
    userId,
    triggerType,
    JSON.stringify(layersCleared),
    residualPiiCount,
    JSON.stringify(fieldsErased),
    JSON.stringify(recordsAnonymised),
    tombstoneId,
    hashProof,
    timestamp
  );

  return {
    certificate_id: certificateId,
    user_id: userId,
    trigger_type: triggerType,
    layers_cleared: layersCleared,
    residual_pii_count: residualPiiCount,
    fields_erased: fieldsErased,
    records_anonymised: recordsAnonymised,
    backup_tombstone_id: tombstoneId,
    hash_proof: hashProof,
    badge: MANDATORY_BADGE,
    limitation_note: LIMITATION_TEXT,
    created_at: timestamp,
  };
}

export function runDataMinimization(): {
  usersMinimized: number;
  fieldsRemoved: string[];
} {
  const db = getSqlDb();
  const profileStore = readProfileStore();
  let usersMinimized = 0;
  const now = new Date().toISOString();

  // Find users who withdrew at least one optional purpose
  const rows = db
    .prepare(
      `SELECT DISTINCT user_id FROM consents
       WHERE is_essential = 0 AND granted = 0`
    )
    .all() as Array<{ user_id: string }>;

  for (const r of rows) {
    const p = profileStore[r.user_id];
    if (p && (p.marketing_tags || p.device_info || p.location_history)) {
      profileStore[r.user_id] = {
        ...p,
        marketing_tags: null,
        device_info: null,
        location_history: null,
        last_used_at: now,
      };
      usersMinimized++;
      appendConsentLog(
        r.user_id,
        "optional_profile",
        "data_minimization",
        "DATA_MINIMIZED",
        "minimization_sweeper",
        now
      );
    }
  }

  writeProfileStore(profileStore);

  return {
    usersMinimized,
    fieldsRemoved: ["marketing_tags", "device_info", "location_history"],
  };
}

export function runOpera7DaySweep(): {
  sweptUsers: number;
  cachesPurged: number;
  profilesTrimmed: number;
  userIds: string[];
} {
  const db = getSqlDb();
  const cutoff = new Date(Date.now() - 7 * 86400_000).toISOString();
  const inactiveUsers = db
    .prepare(
      "SELECT id FROM users WHERE last_active_at <= ? AND is_erased = 0"
    )
    .all(cutoff) as Array<{ id: string }>;

  const profileStore = readProfileStore();
  const sessionCache = readSessionCache();

  let cachesPurged = 0;
  let profilesTrimmed = 0;
  const sweptIds: string[] = [];

  for (const u of inactiveUsers) {
    let touched = false;
    if (u.id in sessionCache) {
      delete sessionCache[u.id];
      cachesPurged++;
      touched = true;
    }
    if (u.id in profileStore) {
      const p = profileStore[u.id];
      if (p.marketing_tags || p.location_history || p.device_info) {
        profileStore[u.id] = {
          ...p,
          marketing_tags: null,
          location_history: null,
          device_info: null,
        };
        profilesTrimmed++;
        touched = true;
      }
    }
    if (touched) sweptIds.push(u.id);
  }

  writeSessionCache(sessionCache);
  writeProfileStore(profileStore);

  return {
    sweptUsers: sweptIds.length,
    cachesPurged,
    profilesTrimmed,
    userIds: sweptIds,
  };
}
