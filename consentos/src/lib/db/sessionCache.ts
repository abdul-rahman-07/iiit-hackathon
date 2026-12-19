import fs from "fs";
import path from "path";

const DATA_DIR = path.join(process.cwd(), "data");
const CACHE_PATH = path.join(DATA_DIR, "session_cache.json");

export interface SessionCacheEntry {
  cached_email: string;
  cached_phone: string;
  cached_recommendations: string[];
  cached_at: string;
}

export type SessionCacheMap = Record<string, SessionCacheEntry>;

function ensureCacheFile(): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(CACHE_PATH)) {
    fs.writeFileSync(CACHE_PATH, JSON.stringify({}, null, 2), "utf8");
  }
}

export function readSessionCache(): SessionCacheMap {
  ensureCacheFile();
  try {
    return JSON.parse(fs.readFileSync(CACHE_PATH, "utf8")) as SessionCacheMap;
  } catch {
    return {};
  }
}

export function writeSessionCache(cache: SessionCacheMap): void {
  ensureCacheFile();
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), "utf8");
}

export function getCacheByUserId(userId: string): SessionCacheEntry | null {
  const cache = readSessionCache();
  return cache[userId] ?? null;
}

export function deleteCacheByUserId(userId: string): boolean {
  const cache = readSessionCache();
  if (!(userId in cache)) return false;
  delete cache[userId];
  writeSessionCache(cache);
  return true;
}
