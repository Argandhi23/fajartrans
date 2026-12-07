import { NextRequest, NextResponse } from "next/server";
import {
  authenticateSimUser,
  createSessionToken,
  getSessionCookieOptions,
  SIM_SESSION_COOKIE,
  verifySessionToken,
} from "@/lib/sim/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

function isHttpsRequest(request: NextRequest): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  return request.nextUrl.protocol === "https:";
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(SIM_SESSION_COOKIE)?.value;
  const session = verifySessionToken(token);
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
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Format permintaan tidak valid." },
      { status: 400, headers: NO_CACHE_HEADERS }
    );
  }

  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return NextResponse.json(
      { ok: false, error: "Format permintaan tidak valid." },
      { status: 400, headers: NO_CACHE_HEADERS }
    );
  }

  const record = body as Record<string, unknown>;
  const username =
    typeof record.username === "string" ? record.username : "";
  const password =
    typeof record.password === "string" ? record.password : "";

  const user = authenticateSimUser(username, password);
  if (!user) {
    return NextResponse.json(
      { ok: false, error: "Username atau kata sandi tidak sesuai." },
      { status: 401, headers: NO_CACHE_HEADERS }
    );
  }

  const token = createSessionToken(user);
  const response = NextResponse.json(
    { ok: true, user },
    { status: 200, headers: NO_CACHE_HEADERS }
  );
  response.cookies.set(
    SIM_SESSION_COOKIE,
    token,
    getSessionCookieOptions(isHttpsRequest(request))
  );
  return response;
}

export async function DELETE(request: NextRequest) {
  const response = NextResponse.json(
    { ok: true },
    { status: 200, headers: NO_CACHE_HEADERS }
  );
  response.cookies.set(SIM_SESSION_COOKIE, "", {
    ...getSessionCookieOptions(isHttpsRequest(request)),
    maxAge: 0,
  });
  return response;
}
