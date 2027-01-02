import crypto from "node:crypto";

export const ADMIN_SESSION_COOKIE = "fajartrans_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 jam
const MIN_PRODUCTION_SECRET_LENGTH = 32;
const SCRYPT_HASH_RE = /^scrypt\$[0-9a-f]{16,64}\$[0-9a-f]{128}$/i;

const LOCAL_DEV_FALLBACK_PASSWORD = ["Owner", "Fajar", "2026!"].join("");
const LOCAL_DEV_FALLBACK_SECRET =
  "local-dev-only-fajartrans-admin-signing-key-not-for-production";

export interface AdminAuthUser {
  username: string;
  name: string;
  role: "Owner";
}

export interface AdminSessionPayload {
  sub: string;
  name: string;
  role: "Owner";
  iat: number;
  exp: number;
  jti: string;
}

export interface AuthConfigStatus {
  ready: boolean;
  reason?: string;
}

interface ResolvedOwnerCredentials {
  username: string;
  passwordPlain: string | null;
  passwordHash: string | null;
  name: string;
  role: "Owner";
}

export function isStrictProductionEnv(): boolean {
  return (
    process.env.NODE_ENV === "production" ||
    process.env.REQUIRE_STRICT_AUTH === "true" ||
    process.env.VERCEL === "1" ||
    process.env.VERCEL_ENV === "production" ||
    process.env.VERCEL_ENV === "preview"
  );
}

function resolveEnvAuthSecret(): string | null {
  const raw = (process.env.ADMIN_AUTH_SECRET || "").trim();
  if (!raw) return null;
  if (isStrictProductionEnv() && raw.length < MIN_PRODUCTION_SECRET_LENGTH) {
    return null;
  }
  return raw;
}

function getEffectiveAuthSecret(): string | null {
  const fromEnv = resolveEnvAuthSecret();
  if (fromEnv) return fromEnv;
  if (isStrictProductionEnv()) return null;
  return LOCAL_DEV_FALLBACK_SECRET;
}

function resolveOwnerCredentials(): ResolvedOwnerCredentials | null {
  const username = (process.env.ADMIN_OWNER_USERNAME || "owner").trim();
  const passwordHash = (process.env.ADMIN_OWNER_PASSWORD_HASH || "").trim();
  const envPassword = process.env.ADMIN_OWNER_PASSWORD || "";

  if (passwordHash) {
    if (!SCRYPT_HASH_RE.test(passwordHash)) {
      return null;
    }
    return {
      username,
      passwordPlain: null,
      passwordHash,
      name: "Owner Fajar Trans",
      role: "Owner",
    };
  }

  if (envPassword) {
    return {
      username,
      passwordPlain: envPassword,
      passwordHash: null,
      name: "Owner Fajar Trans",
      role: "Owner",
    };
  }

  if (isStrictProductionEnv()) {
    return null;
  }

  return {
    username,
    passwordPlain: LOCAL_DEV_FALLBACK_PASSWORD,
    passwordHash: null,
    name: "Owner Fajar Trans",
    role: "Owner",
  };
}

export function getAuthConfigStatus(): AuthConfigStatus {
  const secret = getEffectiveAuthSecret();
  const owner = resolveOwnerCredentials();
  if (!secret || !owner) {
    return {
      ready: false,
      reason:
        "Konfigurasi keamanan server belum lengkap. Silakan hubungi pengelola sistem.",
    };
  }
  return { ready: true };
}

/**
 * Constant-time equality over SHA-256 digests so input byte length is never leaked.
 */
function timingSafeTextEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Format hash: scrypt$<saltHex>$<derivedKeyHex>
 */
export function hashPasswordScrypt(password: string, saltHex?: string): string {
  const salt = saltHex ?? crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function verifyScryptPassword(password: string, storedHash: string): boolean {
  if (!SCRYPT_HASH_RE.test(storedHash)) return false;
  const [, salt, expectedHex] = storedHash.split("$");
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function authenticateAdminUser(
  username: string,
  password: string
): AdminAuthUser | null {
  if (!getAuthConfigStatus().ready) return null;

  const normalized = username.trim().toLowerCase();
  if (!normalized || !password || password.length > 256) return null;

  const owner = resolveOwnerCredentials();
  if (!owner) return null;

  const usernameMatches = timingSafeTextEqual(
    normalized,
    owner.username.toLowerCase()
  );

  const passwordMatches = owner.passwordHash
    ? verifyScryptPassword(password, owner.passwordHash)
    : owner.passwordPlain !== null &&
      timingSafeTextEqual(password, owner.passwordPlain);

  if (!usernameMatches || !passwordMatches) {
    return null;
  }

  return {
    username: owner.username,
    name: owner.name,
    role: owner.role,
  };
}

// === REVOKED TOKEN JTI STORE (for immediate logout invalidation per instance) ===
const globalAuthStores = globalThis as unknown as {
  __fajarRevokedJtis?: Map<string, number>;
  __fajarAdminLoginRateMap?: Map<string, MemoryRateState>;
};

function getRevokedJtiMap(): Map<string, number> {
  if (!globalAuthStores.__fajarRevokedJtis) {
    globalAuthStores.__fajarRevokedJtis = new Map();
  }
  return globalAuthStores.__fajarRevokedJtis;
}

export function revokeSessionJti(jti: string, expSec: number): void {
  if (!jti) return;
  const map = getRevokedJtiMap();
  const nowSec = Math.floor(Date.now() / 1000);
  for (const [k, exp] of map.entries()) {
    if (exp <= nowSec) map.delete(k);
  }
  map.set(jti, expSec);
}

function isJtiRevoked(jti: string): boolean {
  if (!jti) return false;
  const exp = getRevokedJtiMap().get(jti);
  if (!exp) return false;
  if (exp <= Math.floor(Date.now() / 1000)) {
    getRevokedJtiMap().delete(jti);
    return false;
  }
  return true;
}

function signPayload(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionToken(
  user: AdminAuthUser,
  nowMs: number = Date.now()
): string {
  const secret = getEffectiveAuthSecret();
  if (!secret) {
    throw new Error("ADMIN_AUTH_SECRET is not configured.");
  }
  const iat = Math.floor(nowMs / 1000);
  const payload: AdminSessionPayload = {
    sub: user.username,
    name: user.name,
    role: "Owner",
    iat,
    exp: iat + SESSION_TTL_SECONDS,
    jti: crypto.randomBytes(12).toString("base64url"),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(encoded, secret);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  nowMs: number = Date.now()
): AdminSessionPayload | null {
  if (!token || typeof token !== "string") return null;
  if (!getAuthConfigStatus().ready) return null;

  const secret = getEffectiveAuthSecret();
  const owner = resolveOwnerCredentials();
  if (!secret || !owner) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = signPayload(encoded, secret);
  if (!timingSafeTextEqual(sig, expectedSig)) return null;

  try {
    const raw = Buffer.from(encoded, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as Partial<AdminSessionPayload>;
    if (
      typeof parsed.sub !== "string" ||
      typeof parsed.name !== "string" ||
      parsed.role !== "Owner" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.sub.toLowerCase() !== owner.username.toLowerCase()) {
      return null;
    }
    const nowSec = Math.floor(nowMs / 1000);
    if (parsed.exp <= nowSec) {
      return null;
    }
    const jti = typeof parsed.jti === "string" ? parsed.jti : "";
    if (jti && isJtiRevoked(jti)) {
      return null;
    }
    return {
      sub: parsed.sub,
      name: parsed.name,
      role: "Owner",
      iat: typeof parsed.iat === "number" ? parsed.iat : nowSec,
      exp: parsed.exp,
      jti,
    };
  } catch {
    return null;
  }
}

export function getSessionCookieOptions(isHttps: boolean = false) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps || process.env.VERCEL === "1",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function hashClientIdentifier(rawValue: string): string {
  const secret = getEffectiveAuthSecret() ?? "fajartrans-ip-salt";
  return crypto
    .createHmac("sha256", secret)
    .update(rawValue || "unknown")
    .digest("hex")
    .slice(0, 32);
}

/**
 * Verifikasi Origin / Referer + Sec-Fetch-Site untuk mencegah CSRF lintas situs.
 */
export function verifySameOriginRequest(headers: Headers): boolean {
  const secFetchSite = (headers.get("sec-fetch-site") || "").trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return false;
  }

  const host = (headers.get("host") || headers.get("x-forwarded-host") || "")
    .split(",")[0]
    .trim()
    .toLowerCase();

  if (!host) return false;

  const forwardedProto = (headers.get("x-forwarded-proto") || "")
    .split(",")[0]
    .trim()
    .toLowerCase();

  const origin = headers.get("origin");
  if (origin) {
    try {
      const parsed = new URL(origin);
      if (parsed.host.toLowerCase() !== host) return false;
      if (forwardedProto === "https" && parsed.protocol !== "https:") return false;
      return true;
    } catch {
      return false;
    }
  }

  const referer = headers.get("referer");
  if (referer) {
    try {
      const parsed = new URL(referer);
      if (parsed.host.toLowerCase() !== host) return false;
      if (forwardedProto === "https" && parsed.protocol !== "https:") return false;
      return true;
    } catch {
      return false;
    }
  }

  // Reject if Fetch Metadata indicates cross-origin without verified Origin/Referer
  if (secFetchSite && secFetchSite !== "same-origin" && secFetchSite !== "none") {
    return false;
  }

  return true;
}

export function isJsonContentType(headers: Headers): boolean {
  const ct = (headers.get("content-type") || "").toLowerCase();
  return ct.includes("application/json");
}

// === IN-MEMORY FALLBACK RATE LIMITER ===
interface MemoryRateState {
  attempts: number;
  windowStartMs: number;
  lockedUntilMs: number | null;
}

const RATE_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;

function getRateMap(): Map<string, MemoryRateState> {
  if (!globalAuthStores.__fajarAdminLoginRateMap) {
    globalAuthStores.__fajarAdminLoginRateMap = new Map();
  }
  return globalAuthStores.__fajarAdminLoginRateMap;
}

export interface RateLimitVerdict {
  allowed: boolean;
  remainingAttempts: number;
  retryAfterSeconds: number;
}

export function checkMemoryLoginRateLimit(
  key: string,
  recordFailure: boolean,
  nowMs: number = Date.now(),
  maxAttempts: number = 5
): RateLimitVerdict {
  const map = getRateMap();

  // Opportunistic cleanup to keep memory bounded
  if (map.size > 500) {
    for (const [k, state] of map.entries()) {
      const expiredWindow = state.windowStartMs + RATE_WINDOW_MS <= nowMs;
      const expiredLock = !state.lockedUntilMs || state.lockedUntilMs <= nowMs;
      if (expiredWindow && expiredLock) map.delete(k);
    }
  }

  const existing = map.get(key);

  if (existing?.lockedUntilMs && existing.lockedUntilMs > nowMs) {
    return {
      allowed: false,
      remainingAttempts: 0,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil((existing.lockedUntilMs - nowMs) / 1000)
      ),
    };
  }

  if (!recordFailure) {
    if (!existing || existing.windowStartMs + RATE_WINDOW_MS <= nowMs) {
      return {
        allowed: true,
        remainingAttempts: maxAttempts,
        retryAfterSeconds: 0,
      };
    }
    return {
      allowed: true,
      remainingAttempts: Math.max(0, maxAttempts - existing.attempts),
      retryAfterSeconds: 0,
    };
  }

  if (!existing || existing.windowStartMs + RATE_WINDOW_MS <= nowMs) {
    const attempts = 1;
    const lockedUntilMs = attempts >= maxAttempts ? nowMs + LOCKOUT_MS : null;
    map.set(key, { attempts, windowStartMs: nowMs, lockedUntilMs });
    return {
      allowed: !lockedUntilMs,
      remainingAttempts: Math.max(0, maxAttempts - attempts),
      retryAfterSeconds: lockedUntilMs ? Math.ceil(LOCKOUT_MS / 1000) : 0,
    };
  }

  const attempts = existing.attempts + 1;
  const lockedUntilMs = attempts >= maxAttempts ? nowMs + LOCKOUT_MS : null;
  map.set(key, {
    attempts,
    windowStartMs: existing.windowStartMs,
    lockedUntilMs,
  });

  return {
    allowed: !lockedUntilMs,
    remainingAttempts: Math.max(0, maxAttempts - attempts),
    retryAfterSeconds: lockedUntilMs ? Math.ceil(LOCKOUT_MS / 1000) : 0,
  };
}

export function clearMemoryLoginRateLimit(key: string): void {
  getRateMap().delete(key);
}
