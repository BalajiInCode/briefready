const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;

// In-memory store of recent request timestamps per IP (resets on cold start)
const ipHits = new Map<string, number[]>();

export const getClientIp = (req: Request): string => {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  return forwarded || realIp || "unknown";
};

export const isRateLimited = (
  ip: string,
  maxRequests = RATE_LIMIT_MAX,
  windowMs = RATE_LIMIT_WINDOW_MS,
): boolean => {
  const now = Date.now();
  const cutoff = now - windowMs;
  const recent = (ipHits.get(ip) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    ipHits.set(ip, recent);
    return true;
  }

  recent.push(now);
  ipHits.set(ip, recent);

  // Clean up old IPs if the map grows large
  if (ipHits.size > 1000) {
    for (const [key, hits] of ipHits) {
      if (hits.every((ts) => ts <= cutoff)) ipHits.delete(key);
    }
  }
  return false;
};

export const checkRateLimit = (req: Request): Response | null => {
  if (!isRateLimited(getClientIp(req))) return null;
  return Response.json(
    { error: "Too many requests right now. Please wait a minute and try again." },
    { status: 429, headers: { "Retry-After": "60" } },
  );
};
