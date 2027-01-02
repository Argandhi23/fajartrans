import { NextRequest, NextResponse } from "next/server";
import { verifySameOriginRequest } from "@/lib/admin/auth";
import { getClientIpHash } from "@/lib/admin/http";
import { hitVisitorBucketsInSupabase } from "@/lib/admin/storage";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const DEDUP_COOKIE = "ft_v_seen";
const DEDUP_TTL_SECONDS = 60;
const MAX_LOCAL_BUCKETS = 200;
const MAX_RECENT_IP_ENTRIES = 1000;

export interface VisitorStats {
  today: number;
  week: number;
  month: number;
  year: number;
  total: number;
  updatedAt: string;
}

interface LocalStoreData {
  total: number;
  buckets: Record<string, number>;
}

const globalForVisitors = globalThis as unknown as {
  __fajarVisitorStore?: LocalStoreData;
  __fajarVisitorIpHits?: Map<string, number>;
};

function isIpRecentlyCounted(ipHash: string, nowMs: number = Date.now()): boolean {
  if (!globalForVisitors.__fajarVisitorIpHits) {
    globalForVisitors.__fajarVisitorIpHits = new Map();
  }
  const map = globalForVisitors.__fajarVisitorIpHits;
  if (map.size > MAX_RECENT_IP_ENTRIES) {
    for (const [key, exp] of map.entries()) {
      if (exp <= nowMs) map.delete(key);
    }
  }
  const exp = map.get(ipHash);
  if (exp && exp > nowMs) return true;
  map.set(ipHash, nowMs + DEDUP_TTL_SECONDS * 1000);
  return false;
}

function readLocalStore(): LocalStoreData {
  if (!globalForVisitors.__fajarVisitorStore) {
    globalForVisitors.__fajarVisitorStore = { total: 0, buckets: {} };
  }
  return globalForVisitors.__fajarVisitorStore;
}

function pruneLocalBuckets(store: LocalStoreData) {
  const keys = Object.keys(store.buckets);
  if (keys.length > MAX_LOCAL_BUCKETS) {
    const sorted = keys.sort();
    for (const oldKey of sorted.slice(0, keys.length - MAX_LOCAL_BUCKETS)) {
      delete store.buckets[oldKey];
    }
  }
}

function getWibBucketKeys(now = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });

  const parts = formatter.formatToParts(now);
  const yearStr =
    parts.find((p) => p.type === "year")?.value || String(now.getUTCFullYear());
  const monthStr =
    parts.find((p) => p.type === "month")?.value ||
    String(now.getUTCMonth() + 1).padStart(2, "0");
  const dayStr =
    parts.find((p) => p.type === "day")?.value ||
    String(now.getUTCDate()).padStart(2, "0");

  const yearNum = parseInt(yearStr, 10);
  const monthNum = parseInt(monthStr, 10);
  const dayNum = parseInt(dayStr, 10);

  const utcDate = new Date(Date.UTC(yearNum, monthNum - 1, dayNum));
  const dayOfWeek = utcDate.getUTCDay() || 7;
  utcDate.setUTCDate(utcDate.getUTCDate() + 4 - dayOfWeek);
  const yearStart = new Date(Date.UTC(utcDate.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((utcDate.getTime() - yearStart.getTime()) / 86400000 + 1) / 7
  );
  const weekStr = String(weekNo).padStart(2, "0");

  return {
    dayKey: `day-${yearStr}-${monthStr}-${dayStr}`,
    weekKey: `week-${utcDate.getUTCFullYear()}-W${weekStr}`,
    monthKey: `month-${yearStr}-${monthStr}`,
    yearKey: `year-${yearStr}`,
    totalKey: "total-all-time",
  };
}

async function handleVisitorCount(
  shouldIncrement: boolean
): Promise<VisitorStats> {
  const { dayKey, weekKey, monthKey, yearKey, totalKey } = getWibBucketKeys();
  const keys = [dayKey, weekKey, monthKey, yearKey, totalKey];

  const dbCounts = await hitVisitorBucketsInSupabase(keys, shouldIncrement);
  if (dbCounts) {
    const today = Math.max(0, dbCounts[dayKey] ?? 0);
    const week = Math.max(today, dbCounts[weekKey] ?? 0);
    const month = Math.max(week, dbCounts[monthKey] ?? 0);
    const year = Math.max(month, dbCounts[yearKey] ?? 0);
    const total = Math.max(year, dbCounts[totalKey] ?? 0);
    return {
      today,
      week,
      month,
      year,
      total,
      updatedAt: new Date().toISOString(),
    };
  }

  // In-memory local fallback (non-blocking, bounded)
  const local = readLocalStore();
  if (shouldIncrement) {
    local.total = (local.total || 0) + 1;
    local.buckets[dayKey] = (local.buckets[dayKey] || 0) + 1;
    local.buckets[weekKey] = (local.buckets[weekKey] || 0) + 1;
    local.buckets[monthKey] = (local.buckets[monthKey] || 0) + 1;
    local.buckets[yearKey] = (local.buckets[yearKey] || 0) + 1;
    pruneLocalBuckets(local);
  }

  const today = Math.max(0, local.buckets[dayKey] ?? 0);
  const week = Math.max(today, local.buckets[weekKey] ?? today);
  const month = Math.max(week, local.buckets[monthKey] ?? week);
  const year = Math.max(month, local.buckets[yearKey] ?? month);
  const total = Math.max(year, local.total ?? year);

  return {
    today,
    week,
    month,
    year,
    total,
    updatedAt: new Date().toISOString(),
  };
}

const NO_CACHE_HEADERS = {
  "Cache-Control":
    "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
};

/**
 * GET is strictly read-only (never mutates counter state).
 */
export async function GET() {
  const stats = await handleVisitorCount(false);
  return NextResponse.json(stats, { status: 200, headers: NO_CACHE_HEADERS });
}

/**
 * POST increments visit counters with same-origin enforcement and 60s cookie dedup.
 */
export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request.headers)) {
    return NextResponse.json(
      { error: "Forbidden" },
      { status: 403, headers: NO_CACHE_HEADERS }
    );
  }

  const hasDedupCookie = Boolean(request.cookies.get(DEDUP_COOKIE)?.value);
  const ipHash = getClientIpHash(request);
  const recentlyHitByIp = hasDedupCookie
    ? true
    : isIpRecentlyCounted(ipHash);
  const shouldIncrement = !hasDedupCookie && !recentlyHitByIp;
  const stats = await handleVisitorCount(shouldIncrement);
  const response = NextResponse.json(stats, {
    status: 200,
    headers: NO_CACHE_HEADERS,
  });

  if (!hasDedupCookie) {
    const isHttps =
      request.headers.get("x-forwarded-proto")?.split(",")[0].trim() ===
        "https" ||
      request.nextUrl.protocol === "https:" ||
      process.env.VERCEL === "1";
    response.cookies.set(DEDUP_COOKIE, "1", {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: DEDUP_TTL_SECONDS,
    });
  }

  return response;
}
