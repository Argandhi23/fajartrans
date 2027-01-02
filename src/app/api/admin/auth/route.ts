import { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  authenticateAdminUser,
  createSessionToken,
  getAuthConfigStatus,
  getSessionCookieOptions,
  isJsonContentType,
  verifySameOriginRequest,
} from "@/lib/admin/auth";
import {
  getClientIpHash,
  NO_CACHE_HEADERS,
  readJsonBodyWithLimit,
} from "@/lib/admin/http";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  revokeSessionInSupabase,
  verifyActiveSession,
  writeAdminAuditLog,
} from "@/lib/admin/storage";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const MAX_AUTH_BODY_BYTES = 4_096;

function isHttpsRequest(request: NextRequest): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  return request.nextUrl.protocol === "https:";
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const session = await verifyActiveSession(token);
  if (!session) {
    return NextResponse.json(
      { authenticated: false, user: null },
      { status: 401, headers: NO_CACHE_HEADERS }
    );
  }
  return NextResponse.json(
    {
      authenticated: true,
      user: {
        username: session.sub,
        name: session.name,
        role: session.role,
      },
    },
    { status: 200, headers: NO_CACHE_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request.headers)) {
    return NextResponse.json(
      { ok: false, error: "Permintaan ditolak (origin tidak valid)." },
      { status: 403, headers: NO_CACHE_HEADERS }
    );
  }

  if (!isJsonContentType(request.headers)) {
    return NextResponse.json(
      { ok: false, error: "Content-Type harus application/json." },
      { status: 415, headers: NO_CACHE_HEADERS }
    );
  }

  const configStatus = getAuthConfigStatus();
  if (!configStatus.ready) {
    console.error(
      "[admin/auth] Strict auth configuration missing. Set ADMIN_OWNER_PASSWORD (or ADMIN_OWNER_PASSWORD_HASH) and ADMIN_AUTH_SECRET (>=32 chars)."
    );
    return NextResponse.json(
      { ok: false, error: configStatus.reason },
      { status: 503, headers: NO_CACHE_HEADERS }
    );
  }

  const ipHash = getClientIpHash(request);
  const ipKey = `login:ip:${ipHash}`;
  const accountKey = "login:account:owner";

  const [ipPreCheck, acctPreCheck] = await Promise.all([
    checkLoginRateLimit(ipKey, false, 5),
    checkLoginRateLimit(accountKey, false, 15),
  ]);

  if (!ipPreCheck.allowed || !acctPreCheck.allowed) {
    const retryAfter = Math.max(
      ipPreCheck.retryAfterSeconds,
      acctPreCheck.retryAfterSeconds
    );
    const minutes = Math.max(1, Math.ceil(retryAfter / 60));
    return NextResponse.json(
      {
        ok: false,
        error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${minutes} menit.`,
      },
      {
        status: 429,
        headers: {
          ...NO_CACHE_HEADERS,
          "Retry-After": String(retryAfter),
        },
      }
    );
  }

  const parsedBody = await readJsonBodyWithLimit(request, MAX_AUTH_BODY_BYTES);
  if (!parsedBody.ok) {
    return NextResponse.json(
      { ok: false, error: parsedBody.error },
      { status: parsedBody.status, headers: NO_CACHE_HEADERS }
    );
  }

  const record = parsedBody.data;
  const username = typeof record.username === "string" ? record.username : "";
  const password = typeof record.password === "string" ? record.password : "";

  const user = authenticateAdminUser(username, password);
  if (!user) {
    const [ipVerdict, acctVerdict] = await Promise.all([
      checkLoginRateLimit(ipKey, true, 5),
      checkLoginRateLimit(accountKey, true, 15),
    ]);

    await writeAdminAuditLog({
      actor: username.trim().slice(0, 40) || "anonymous",
      action: "auth.login_failed",
      ipHash,
      details: {
        locked: !ipVerdict.allowed || !acctVerdict.allowed,
        remainingAttempts: ipVerdict.remainingAttempts,
      },
    });

    if (!ipVerdict.allowed || !acctVerdict.allowed) {
      const retryAfter = Math.max(
        ipVerdict.retryAfterSeconds,
        acctVerdict.retryAfterSeconds
      );
      const minutes = Math.max(1, Math.ceil(retryAfter / 60));
      return NextResponse.json(
        {
          ok: false,
          error: `Terlalu banyak percobaan gagal. Akun dikunci sementara selama ${minutes} menit.`,
        },
        {
          status: 429,
          headers: {
            ...NO_CACHE_HEADERS,
            "Retry-After": String(retryAfter),
          },
        }
      );
    }

    return NextResponse.json(
      { ok: false, error: "Username atau kata sandi tidak sesuai." },
      { status: 401, headers: NO_CACHE_HEADERS }
    );
  }

  await Promise.all([
    clearLoginRateLimit(ipKey),
    clearLoginRateLimit(accountKey),
  ]);
  await writeAdminAuditLog({
    actor: user.username,
    action: "auth.login_success",
    ipHash,
  });

  const token = createSessionToken(user);
  const response = NextResponse.json(
    { ok: true, user },
    { status: 200, headers: NO_CACHE_HEADERS }
  );
  response.cookies.set(
    ADMIN_SESSION_COOKIE,
    token,
    getSessionCookieOptions(isHttpsRequest(request))
  );
  return response;
}

export async function DELETE(request: NextRequest) {
  if (!verifySameOriginRequest(request.headers)) {
    return NextResponse.json(
      { ok: false, error: "Permintaan ditolak (origin tidak valid)." },
      { status: 403, headers: NO_CACHE_HEADERS }
    );
  }

  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const session = await verifyActiveSession(token);
  if (session) {
    await revokeSessionInSupabase(session.jti, session.exp);
    await writeAdminAuditLog({
      actor: session.sub,
      action: "auth.logout",
      ipHash: getClientIpHash(request),
    });
  }

  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: NO_CACHE_HEADERS }
  );
  response.cookies.set(ADMIN_SESSION_COOKIE, "", {
    ...getSessionCookieOptions(isHttpsRequest(request)),
    maxAge: 0,
  });
  return response;
}
