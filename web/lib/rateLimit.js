const rateLimitStore =
  globalThis.__midnight_rate_limits || (globalThis.__midnight_rate_limits = new Map());

function pruneExpired(now) {
  if (rateLimitStore.size < 2000) return;
  for (const [k, entry] of rateLimitStore.entries()) {
    if (!entry || entry.resetAt <= now) {
      rateLimitStore.delete(k);
    }
  }
}

/**
 * Sabit pencere (fixed-window) hız sınırlayıcı.
 */
export function checkRateLimit(bucket, key, { windowMs = 60_000, max = 30 } = {}) {
  const now = Date.now();
  pruneExpired(now);

  const compositeKey = `${bucket}:${key}`;
  const current = rateLimitStore.get(compositeKey);

  if (!current || current.resetAt <= now) {
    rateLimitStore.set(compositeKey, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, max - 1),
      retryAfterSec: Math.ceil(windowMs / 1000),
    };
  }

  if (current.count >= max) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, max - current.count),
    retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
  };
}

export function getClientIp(request) {
  if (!request?.headers) return 'unknown';
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  return realIp || 'unknown';
}
