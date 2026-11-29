const GLOBAL_RATE_LIMITS = globalThis.__us1poolsRateLimits ??= new Map();

const ALLOWED_ORIGINS = new Set([
  "https://www.us1pools.com",
  "https://us1pools.com",
]);

const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const MAX_API_BODY_BYTES = 16 * 1024;

export function setApiHeaders(res) {
  if (typeof res?.setHeader !== "function") return;
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
}

export function getHeader(req, name) {
  if (!req?.headers) return undefined;
  const headerName = name.toLowerCase();

  if (typeof req.headers.get === "function") {
    return req.headers.get(headerName) ?? undefined;
  }

  return req.headers[headerName] ?? req.headers[name] ?? undefined;
}

export function getClientIp(req) {
  const forwardedFor = getHeader(req, "x-vercel-forwarded-for") || getHeader(req, "x-forwarded-for");
  if (forwardedFor) {
    return forwardedFor.split(",")[0].trim();
  }

  return (
    getHeader(req, "x-real-ip") ||
    req?.socket?.remoteAddress ||
    req?.connection?.remoteAddress ||
    "unknown"
  );
}

export function isAllowedOrigin(req, env = process.env) {
  const origin = getHeader(req, "origin");
  const isProd = String(env.VERCEL_ENV || "").toLowerCase() === "production";

  if (!origin) {
    return !isProd;
  }

  if (ALLOWED_ORIGINS.has(origin)) return true;
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return true;

  try {
    const originUrl = new URL(origin);
    if (String(env.VERCEL_ENV || "").toLowerCase() === "preview" && originUrl.protocol === "https:" && originUrl.hostname.endsWith(".vercel.app")) {
      return true;
    }

    const requestHost =
      getHeader(req, "x-forwarded-host") ||
      getHeader(req, "host");

    if (!requestHost) return false;
    return originUrl.host === requestHost;
  } catch {
    return false;
  }
}

export function isBodyWithinLimit(req, maxBytes = MAX_API_BODY_BYTES) {
  const contentLength = Number(getHeader(req, "content-length") || 0);
  if (contentLength > maxBytes) return false;
  if (typeof req?.body === "string") {
    return Buffer.byteLength(req.body, "utf8") <= maxBytes;
  }
  if (req?.body && typeof req.body === "object") {
    try {
      return Buffer.byteLength(JSON.stringify(req.body), "utf8") <= maxBytes;
    } catch {
      return false;
    }
  }
  return true;
}

export async function verifyTurnstile(token, { req, env = process.env, fetchImpl = fetch } = {}) {
  const secret = String(env.TURNSTILE_SECRET_KEY || "").trim();
  if (!secret) {
    return { ok: true, skipped: true };
  }

  const cleaned = normalizeText(token, 4096);
  if (!cleaned) {
    return { ok: false, error: "Security verification required. Please try again." };
  }

  const form = new URLSearchParams();
  form.set("secret", secret);
  form.set("response", cleaned);
  const ip = req ? getClientIp(req) : "";
  if (ip && ip !== "unknown") form.set("remoteip", ip);

  try {
    const response = await fetchImpl(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form.toString(),
      signal: typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(5000) : undefined,
    });
    if (!response.ok) {
      return { ok: false, error: "Security verification failed. Please retry." };
    }
    const data = await response.json().catch(() => null);
    if (!data || data.success !== true) {
      return { ok: false, error: "Security verification did not pass. Please retry." };
    }
    return { ok: true, skipped: false };
  } catch {
    return { ok: false, error: "Could not complete security verification." };
  }
}

export function normalizeText(value, maxLength = 500) {
  if (typeof value !== "string") return "";
  return value
    .replace(/\0/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function normalizeMultilineText(value, maxLength = 3000) {
  if (typeof value !== "string") return "";
  return value
    .replace(/\0/g, "")
    .replace(/\r/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, maxLength);
}

export function digitsOnly(value) {
  return String(value ?? "").replace(/\D/g, "");
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function enforceRateLimit(req, res, { namespace, windowMs, maxRequests }) {
  const now = Date.now();
  if (GLOBAL_RATE_LIMITS.size > 1000) {
    for (const [k, stamps] of GLOBAL_RATE_LIMITS.entries()) {
      const fresh = stamps.filter((ts) => now - ts < windowMs);
      if (fresh.length) GLOBAL_RATE_LIMITS.set(k, fresh);
      else GLOBAL_RATE_LIMITS.delete(k);
    }
  }
  const key = `${namespace}:${getClientIp(req)}`;
  const existing = GLOBAL_RATE_LIMITS.get(key) ?? [];
  const recent = existing.filter((timestamp) => now - timestamp < windowMs);

  if (recent.length >= maxRequests) {
    const retryAfterSeconds = Math.max(1, Math.ceil((windowMs - (now - recent[0])) / 1000));
    if (typeof res?.setHeader === "function") {
      res.setHeader("Retry-After", String(retryAfterSeconds));
    }
    GLOBAL_RATE_LIMITS.set(key, recent);
    return {
      allowed: false,
      retryAfterSeconds,
    };
  }

  recent.push(now);
  GLOBAL_RATE_LIMITS.set(key, recent);
  return {
    allowed: true,
    remaining: maxRequests - recent.length,
  };
}

export function jsonError(res, status, error) {
  setApiHeaders(res);
  return res.status(status).json({ error });
}
