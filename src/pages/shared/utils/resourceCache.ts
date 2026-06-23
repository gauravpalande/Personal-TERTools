type CacheEntry<T> = {
  expiresAt: number;
  value: T;
};

const valueCache = new Map<string, CacheEntry<unknown>>();
const pendingCache = new Map<string, Promise<unknown>>();

function isFresh<T>(entry: CacheEntry<T> | undefined): entry is CacheEntry<T> {
  return !!entry && entry.expiresAt > Date.now();
}

/**
 * Returns a cached async resource when fresh, while also deduplicating
 * concurrent reads for the same cache key.
 */
export async function getCachedResource<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> {
  const cached = valueCache.get(key) as CacheEntry<T> | undefined;
  if (isFresh(cached)) {
    return cached.value;
  }

  const pending = pendingCache.get(key) as Promise<T> | undefined;
  if (pending) {
    return pending;
  }

  const request = loader()
    .then((value) => {
      valueCache.set(key, {
        expiresAt: Date.now() + ttlMs,
        value,
      });
      return value;
    })
    .finally(() => {
      pendingCache.delete(key);
    });

  pendingCache.set(key, request);
  return request;
}

export function clearCachedResource(key: string) {
  valueCache.delete(key);
  pendingCache.delete(key);
}
