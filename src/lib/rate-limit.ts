const requestStore = new Map<string, number[]>();
let maxTrackedWindowMs = 60_000;
let lastPruneAt = Date.now();

const PRUNE_INTERVAL_MS = 60_000;
const PRUNE_SIZE_THRESHOLD = 1000;

function pruneStaleEntries(now: number): void {
  const cutoff = now - maxTrackedWindowMs;
  for (const [key, timestamps] of requestStore.entries()) {
    const newest = timestamps[timestamps.length - 1];
    if (newest === undefined || newest <= cutoff) {
      requestStore.delete(key);
    }
  }
  lastPruneAt = now;
}

export function getClientIp(request: Request): string {
  const vercelForwarded = request.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const ip = vercelForwarded.split(",")[0]?.trim();
    if (ip) {
      return ip;
    }
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const parts = forwardedFor
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const rightmostIp = parts[parts.length - 1];
    if (rightmostIp) {
      return rightmostIp;
    }
  }

  return "unknown";
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  if (windowMs > maxTrackedWindowMs) {
    maxTrackedWindowMs = windowMs;
  }

  if (now - lastPruneAt >= PRUNE_INTERVAL_MS || requestStore.size > PRUNE_SIZE_THRESHOLD) {
    pruneStaleEntries(now);
  }

  const windowStart = now - windowMs;
  const existing = requestStore.get(key) ?? [];
  const recent = existing.filter((timestamp) => timestamp > windowStart);

  if (recent.length >= maxRequests) {
    requestStore.set(key, recent);
    const oldestInWindow = recent[0] ?? now;
    const retryAfterMs = Math.max(1000, oldestInWindow + windowMs - now);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.ceil(retryAfterMs / 1000),
    };
  }

  recent.push(now);
  requestStore.set(key, recent);

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSec: 0,
  };
}
