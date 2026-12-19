import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const PROFILE_STORE_PATH = path.join(DATA_DIR, "profile_store.json");

export interface SecondaryUserProfile {
  location_history: string[] | null;
  preferences: {
    categories: string[];
    size: string;
    preferred_colors?: string[];
  } | null;
  device_info: string | null;
  marketing_tags: string[] | null;
  last_used_at: string;
}

export type ProfileStoreMap = Record<string, SecondaryUserProfile>;

function ensureStoreFile(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(PROFILE_STORE_PATH)) {
    fs.writeFileSync(PROFILE_STORE_PATH, JSON.stringify({}, null, 2), "utf8");
  }
}

export function readProfileStore(): ProfileStoreMap {
  ensureStoreFile();
  try {
    return JSON.parse(
      fs.readFileSync(PROFILE_STORE_PATH, "utf8")
    ) as ProfileStoreMap;
  } catch {
    return {};
  }
}

export function writeProfileStore(store: ProfileStoreMap): void {
  ensureStoreFile();
  fs.writeFileSync(PROFILE_STORE_PATH, JSON.stringify(store, null, 2), "utf8");
}

export function getProfileByUserId(
  userId: string
): SecondaryUserProfile | null {
  const store = readProfileStore();
  return store[userId] ?? null;
}

export function deleteProfileByUserId(userId: string): boolean {
  const store = readProfileStore();
  if (!(userId in store)) return false;
  delete store[userId];
  writeProfileStore(store);
  return true;
}

export function stripOptionalFieldsForUser(userId: string): boolean {
  const store = readProfileStore();
  const profile = store[userId];
  if (!profile) return false;
  store[userId] = {
    ...profile,
    location_history: null,
    device_info: null,
    marketing_tags: null,
    last_used_at: new Date().toISOString(),
  };
  writeProfileStore(store);
  return true;
}
