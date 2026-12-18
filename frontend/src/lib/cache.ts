const CACHE_PREFIX = "codshield_cache_v1:";
export const DEFAULT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

interface CacheEnvelope<T> {
  data: T;
  cachedAt: number;
}

function buildKey(scope: string, key: string): string {
  return `${CACHE_PREFIX}${scope}:${key}`;
}

export function readCache<T>(
  scope: string | null | undefined,
  key: string,
  ttlMs: number = DEFAULT_CACHE_TTL_MS
): { data: T; isFresh: boolean } | null {
  if (typeof window === "undefined" || !scope) return null;
  try {
    const raw = window.localStorage.getItem(buildKey(scope, key));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (typeof parsed?.cachedAt !== "number") return null;
    const isFresh = Date.now() - parsed.cachedAt < ttlMs;
    return { data: parsed.data, isFresh };
  } catch {
    return null;
  }
}

export function writeCache<T>(
  scope: string | null | undefined,
  key: string,
  data: T
): void {
  if (typeof window === "undefined" || !scope) return;
  try {
    const payload: CacheEnvelope<T> = { data, cachedAt: Date.now() };
    window.localStorage.setItem(buildKey(scope, key), JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function removeCache(scope: string | null | undefined, key: string): void {
  if (typeof window === "undefined" || !scope) return;
  try {
    window.localStorage.removeItem(buildKey(scope, key));
  } catch {
    // Ignore storage errors
  }
}

export function clearAllAppCache(): void {
  if (typeof window === "undefined") return;
  try {
    const keysToDelete: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX)) {
        keysToDelete.push(k);
      }
    }
    for (const k of keysToDelete) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage errors
  }
}
