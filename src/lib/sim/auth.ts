import crypto from "node:crypto";

export const SIM_SESSION_COOKIE = "fajartrans_sim_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 jam

export interface SimAuthUser {
  username: string;
  name: string;
  role: "Owner";
}

interface StoredOwner extends SimAuthUser {
  password: string;
}

export interface SimSessionPayload {
  sub: string;
  name: string;
  role: "Owner";
  exp: number;
}

function getOwnerAccount(): StoredOwner {
  return {
    username: (process.env.SIM_OWNER_USERNAME || "owner").trim(),
    password: process.env.SIM_OWNER_PASSWORD || "OwnerFajar2026!",
    name: "Owner Fajar Trans",
    role: "Owner",
  };
}

function getAuthSecret(): string {
  return (
    process.env.SIM_AUTH_SECRET ||
    "fajartrans-madiun-internal-ops-signing-key-v1"
  );
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export function authenticateSimUser(
  username: string,
  password: string
): SimAuthUser | null {
  const normalized = username.trim().toLowerCase();
  if (!normalized || !password) return null;

  const owner = getOwnerAccount();
  if (owner.username.toLowerCase() !== normalized) {
    return null;
  }

  if (!timingSafeTextEqual(password, owner.password)) {
    return null;
  }

  return {
    username: owner.username,
    name: owner.name,
    role: owner.role,
  };
}

function signPayload(encodedPayload: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function createSessionToken(
  user: SimAuthUser,
  nowMs: number = Date.now()
): string {
  const payload: SimSessionPayload = {
    sub: user.username,
    name: user.name,
    role: "Owner",
    exp: Math.floor(nowMs / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  );
  const sig = signPayload(encoded);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  nowMs: number = Date.now()
): SimSessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = signPayload(encoded);
  if (!timingSafeTextEqual(sig, expectedSig)) return null;

  try {
    const raw = Buffer.from(encoded, "base64url").toString("utf8");
    const parsed = JSON.parse(raw) as Partial<SimSessionPayload>;
    if (
      typeof parsed.sub !== "string" ||
      typeof parsed.name !== "string" ||
      parsed.role !== "Owner" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp <= Math.floor(nowMs / 1000)) {
      return null;
    }
    return {
      sub: parsed.sub,
      name: parsed.name,
      role: "Owner",
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function getSessionCookieOptions(isHttps: boolean = false) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}
