const DEFAULT_PRUNE_INTERVAL_MS = 5 * 60 * 1000;
const DEFAULT_MAX_ENTRIES = 10_000;

/**
 * Evicts expired entries (where currentTime >= entry.resetAt) from a Map store,
 * and drops oldest entries if size still reaches maxEntries.
 */
export function pruneExpiredMap(store, currentTime, maxEntries = DEFAULT_MAX_ENTRIES) {
  let removed = 0;
  for (const [key, entry] of store.entries()) {
    if (!entry || currentTime >= entry.resetAt) {
      store.delete(key);
      removed += 1;
    }
  }

  if (store.size >= maxEntries) {
    const excess = store.size - maxEntries + 1;
    let dropped = 0;
    for (const key of store.keys()) {
      store.delete(key);
      dropped += 1;
      if (dropped >= excess) break;
    }
    removed += dropped;
  }

  return removed;
}

/**
 * Starts a non-blocking (.unref()) background timer to periodically prune expired
 * entries from one or more in-memory rate-limit/quota Maps.
 */
export function startMapPruner(
  stores,
  { intervalMs = DEFAULT_PRUNE_INTERVAL_MS, now = () => Date.now(), maxEntries = DEFAULT_MAX_ENTRIES } = {}
) {
  const safeInterval = Math.max(1000, Math.min(intervalMs, DEFAULT_PRUNE_INTERVAL_MS));
  const timer = setInterval(() => {
    const currentTime = now();
    for (const store of stores) {
      if (store.size > 0) {
        pruneExpiredMap(store, currentTime, maxEntries);
      }
    }
  }, safeInterval);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }

  return timer;
}
