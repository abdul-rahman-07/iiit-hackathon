import { CONSENT_PAIRS, GENESIS_HASH } from "@/lib/constants";
import { computeLogHash } from "@/lib/crypto/hashChain";
import { generateUserKey } from "@/lib/crypto/privacyUtils";
import { ProfileStoreMap, writeProfileStore } from "@/lib/db/profileStore";
import { SessionCacheMap, writeSessionCache } from "@/lib/db/sessionCache";
import { getSqlDb, setDatabaseLock } from "@/lib/db/sql";

const FIRST_NAMES = [
  "Aarav", "Ananya", "Rohan", "Priya", "Vikram", "Kavya", "Siddharth", "Meera",
  "Arjun", "Divya", "Karthik", "Neha", "Aditya", "Pooja", "Nikhil", "Shreya",
  "Rahul", "Sneha", "Varun", "Lakshmi", "Pranav", "Deepika", "Harish", "Nandini",
];
const LAST_NAMES = [
  "Sharma", "Patel", "Kulkarni", "Nair", "Reddy", "Deshmukh", "Iyer", "Menon",
  "Joshi", "Verma", "Bhat", "Hegde", "Shetty", "Gowda", "Kapoor", "Malhotra",
];
const CITIES = [
  { city: "Bengaluru", state: "Karnataka", pin: "560038", area: "Indiranagar" },
  { city: "Mysuru", state: "Karnataka", pin: "570001", area: "Vijayanagar" },
  { city: "Hubballi", state: "Karnataka", pin: "580020", area: "Vidyanagar" },
  { city: "Mangaluru", state: "Karnataka", pin: "575001", area: "Kadri" },
  { city: "Mumbai", state: "Maharashtra", pin: "400050", area: "Bandra West" },
  { city: "Hyderabad", state: "Telangana", pin: "500034", area: "Banjara Hills" },
];
const PRODUCTS = [
  { name: "Banarasi Silk Dupatta", price: 1890 },
  { name: "Handloom Linen Kurta Set", price: 2250 },
  { name: "Kalamkari Cotton Dress", price: 1650 },
  { name: "Block-Print Festive Tunic", price: 1490 },
  { name: "Chanderi Festive Anarkali", price: 3490 },
];

export interface SeedResult {
  totalUsers: number;
  primaryDemoUser: string;
  minorDemoUser: string;
  consentRows: number;
  logEntries: number;
  ordersCreated: number;
  layer2Profiles: number;
  layer3Caches: number;
  inactiveOver7DaysSeeded: number;
  seededAt: string;
}

export function resetAndSeed(): SeedResult {
  const db = getSqlDb();
  const now = new Date();
  const ts = now.toISOString();
  const staleDate = new Date(now.getTime() - 10 * 86400_000).toISOString();

  let consentRows = 0;
  let logEntries = 0;
  let ordersCreated = 0;
  let inactiveOver7DaysSeeded = 0;

  const profileStore: ProfileStoreMap = {};
  const sessionCache: SessionCacheMap = {};

  const tx = db.transaction(() => {
    db.exec(`
      DELETE FROM blocked_attempts;
      DELETE FROM consent_logs;
      DELETE FROM consents;
      DELETE FROM erasure_history;
      DELETE FROM backup_tombstones;
      DELETE FROM access_logs;
      DELETE FROM incidents;
      DELETE FROM orders;
      DELETE FROM users;
      DELETE FROM sqlite_sequence WHERE name IN ('consents', 'consent_logs', 'erasure_history', 'access_logs', 'blocked_attempts');
    `);

    const insertUser = db.prepare(`
      INSERT INTO users
      (id, user_key, name, email, phone, address, age, guardian_verified, guardian_token, last_active_at, retention_days, retention_expires_at, is_erased)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?, 0)
    `);

    const insertOrder = db.prepare(`
      INSERT INTO orders (id, user_id, product, amount, status)
      VALUES (?, ?, ?, ?, ?)
    `);

    const insertConsent = db.prepare(`
      INSERT INTO consents
      (user_id, field, purpose, why_needed_en, why_needed_kn, is_essential, granted, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertLog = db.prepare(`
      INSERT INTO consent_logs (prev_hash, user_id, field, purpose, action, actor, timestamp, hash)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    let prevHash = GENESIS_HASH;

    // 1. Primary Demo User: Sunita (user_402, age 34, guardian_verified: true, retention_days: 30)
    const sunitaRetention = new Date(
      now.getTime() + 30 * 86400_000
    ).toISOString();

    insertUser.run(
      "user_402",
      generateUserKey("user_402"),
      "Sunita Rao",
      "sunita.rao@gmail.com",
      "9845012310",
      "42 Indiranagar 100 Feet Road, Bengaluru, Karnataka 560038",
      34,
      1,
      ts,
      30,
      sunitaRetention
    );

    insertOrder.run(
      "ORD-402-101",
      "user_402",
      "Kanjivaram Silk Festive Dress",
      4850,
      "DELIVERED"
    );
    insertOrder.run(
      "ORD-402-102",
      "user_402",
      "Chanderi Embroidered Midi Dress",
      2490,
      "SHIPPED"
    );
    ordersCreated += 2;

    for (const pair of CONSENT_PAIRS) {
      insertConsent.run(
        "user_402",
        pair.field,
        pair.purpose,
        pair.whyNeededEn,
        pair.whyNeededKn,
        pair.isEssential ? 1 : 0,
        1,
        ts
      );
      consentRows++;
      const hash = computeLogHash(
        prevHash,
        "user_402",
        pair.field,
        pair.purpose,
        "GRANTED",
        "seed_bootstrap",
        ts
      );
      insertLog.run(
        prevHash,
        "user_402",
        pair.field,
        pair.purpose,
        "GRANTED",
        "seed_bootstrap",
        ts,
        hash
      );
      prevHash = hash;
      logEntries++;
    }

    profileStore["user_402"] = {
      location_history: [
        "Bengaluru, Karnataka (560038) — Indiranagar",
        "Mysuru, Karnataka (570001) — Gokulam",
      ],
      preferences: {
        categories: ["Festive Dresses", "Silk Sarees"],
        size: "M",
        preferred_colors: ["Maroon", "Mustard"],
      },
      device_info: "OnePlus 12 / Android 14 / VastraBazaar App v4.2",
      marketing_tags: ["festive_shopper", "bengaluru_metro", "silk_affinity"],
      last_used_at: ts,
    };

    sessionCache["user_402"] = {
      cached_email: "sunita.rao@gmail.com",
      cached_phone: "9845012310",
      cached_recommendations: [
        "Mysore Crepe Silk Evening Gown",
        "Chanderi Handloom Festive Kurta",
      ],
      cached_at: ts,
    };

    // 2. Remaining 119 synthetic users (user_301 .. user_420, excluding 402)
    for (let num = 301; num <= 420; num++) {
      if (num === 402) continue;
      const idx = num - 301;
      const userId = `user_${num}`;
      const isMinor = num === 405;
      const isStale = num >= 301 && num <= 318; // 18 users inactive >= 7 days for Opera-style sweep demo
      if (isStale) inactiveOver7DaysSeeded++;

      const first = isMinor ? "Aarav" : FIRST_NAMES[idx % FIRST_NAMES.length];
      const last = isMinor ? "Rao" : LAST_NAMES[(idx * 3) % LAST_NAMES.length];
      const city = CITIES[idx % CITIES.length];
      const email = `${first.toLowerCase()}.${last.toLowerCase()}${num}@example.in`;
      const phone = `98${String(10000000 + num * 7919).slice(0, 8)}`;
      const address = `${10 + (idx % 90)} ${city.area}, ${city.city}, ${city.state} ${city.pin}`;
      const age = isMinor ? 14 : 21 + (idx % 35);
      const lastActive = isStale ? staleDate : ts;
      const retentionDays = 30;
      const retentionExpires = new Date(
        now.getTime() + retentionDays * 86400_000
      ).toISOString();

      insertUser.run(
        userId,
        generateUserKey(userId),
        `${first} ${last}`,
        email,
        phone,
        address,
        age,
        isMinor ? 0 : 1,
        lastActive,
        retentionDays,
        retentionExpires
      );

      const prod = PRODUCTS[idx % PRODUCTS.length];
      insertOrder.run(
        `ORD-${num}-01`,
        userId,
        prod.name,
        prod.price,
        idx % 3 === 0 ? "DELIVERED" : "PROCESSING"
      );
      ordersCreated++;

      for (const pair of CONSENT_PAIRS) {
        const granted = isMinor ? (pair.isEssential ? 1 : 0) : 1;
        insertConsent.run(
          userId,
          pair.field,
          pair.purpose,
          pair.whyNeededEn,
          pair.whyNeededKn,
          pair.isEssential ? 1 : 0,
          granted,
          ts
        );
        consentRows++;
      }

      if (num === 301 || num === 405 || num === 420) {
        const hash = computeLogHash(
          prevHash,
          userId,
          "email",
          "order_updates",
          "GRANTED",
          "seed_bootstrap",
          ts
        );
        insertLog.run(
          prevHash,
          userId,
          "email",
          "order_updates",
          "GRANTED",
          "seed_bootstrap",
          ts,
          hash
        );
        prevHash = hash;
        logEntries++;
      }

      profileStore[userId] = {
        location_history: [`${city.city}, ${city.state} (${city.pin})`],
        preferences: { categories: ["Ethnic Wear"], size: ["S", "M", "L"][idx % 3] },
        device_info: "Android 14 / VastraBazaar Mobile",
        marketing_tags: [`${city.city.toLowerCase()}_region`, "mobile_app"],
        last_used_at: lastActive,
      };

      sessionCache[userId] = {
        cached_email: email,
        cached_phone: phone,
        cached_recommendations: [prod.name],
        cached_at: lastActive,
      };
    }
  });

  tx();
  setDatabaseLock(false, null);
  writeProfileStore(profileStore);
  writeSessionCache(sessionCache);

  return {
    totalUsers: 120,
    primaryDemoUser: "user_402",
    minorDemoUser: "user_405",
    consentRows,
    logEntries,
    ordersCreated,
    layer2Profiles: Object.keys(profileStore).length,
    layer3Caches: Object.keys(sessionCache).length,
    inactiveOver7DaysSeeded,
    seededAt: ts,
  };
}

export function ensureSeeded(): void {
  const db = getSqlDb();
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM users")
    .get() as { count: number };
  if (row.count === 0) {
    resetAndSeed();
  }
}
