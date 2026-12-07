import crypto from "node:crypto";

export const SIM_SESSION_COOKIE = "fajartrans_sim_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 jam

export interface SimAuthUser {
  username: string;
  name: string;
  role: string;
}

interface StoredUser extends SimAuthUser {
  password: string;
}

export interface SimSessionPayload {
  sub: string;
  name: string;
  role: string;
  exp: number;
}

const DEFAULT_USERS: StoredUser[] = [
  {
    username: "admin",
    password: process.env.SIM_ADMIN_PASSWORD || "FajarTrans2026!",
    name: "Admin Operasional",
    role: "Administrator",
  },
  {
    username: "owner",
    password: process.env.SIM_OWNER_PASSWORD || "OwnerFajar2026!",
    name: "Pengelola Fajar Trans",
    role: "Pemilik",
  },
  {
    username: "staff",
    password: process.env.SIM_STAFF_PASSWORD || "StaffMadiun2026!",
    name: "Staf Reservasi",
    role: "Operasional",
  },
];

function getAuthSecret(): string {
  return (
    process.env.SIM_AUTH_SECRET ||
    "fajartrans-madiun-internal-ops-signing-key-v1"
  );
}

function getConfiguredUsers(): StoredUser[] {
  const raw = process.env.SIM_USERS_JSON;
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed) && parsed.length > 0) {
        const valid = parsed.filter(
          (item): item is StoredUser =>
            typeof item === "object" &&
            item !== null &&
            typeof (item as Record<string, unknown>).username === "string" &&
            typeof (item as Record<string, unknown>).password === "string" &&
            typeof (item as Record<string, unknown>).name === "string" &&
            typeof (item as Record<string, unknown>).role === "string"
        );
        if (valid.length > 0) return valid;
      }
    } catch {
      // fallback ke konfigurasi standar jika env JSON tidak valid
    }
  }
  return DEFAULT_USERS;
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    // Tetap jalankan perbandingan dummy agar waktu konstan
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

  const users = getConfiguredUsers();
  const matched = users.find((u) => u.username.toLowerCase() === normalized);
  if (!matched) return null;

  if (!timingSafeTextEqual(password, matched.password)) {
    return null;
  }

  return {
    username: matched.username,
    name: matched.name,
    role: matched.role,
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
    role: user.role,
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
      typeof parsed.role !== "string" ||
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
      role: parsed.role,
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
