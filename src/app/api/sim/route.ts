import { NextRequest, NextResponse } from "next/server";
import {
  createInitialDatabase,
  generateFinancialSummaryReport,
  generateFleetUtilizationAndDecisionsReport,
  parseAndVerifyBackupJson,
  runAllFiveTestScenarios,
  serializeBackupJson,
  validateDatabaseIntegrity,
} from "@/lib/sim";
import type { SimDatabase } from "@/lib/sim";
import { SIM_SESSION_COOKIE, verifySessionToken } from "@/lib/sim/auth";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

function isSimDatabaseShape(value: unknown): value is SimDatabase {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const v = value as Record<string, unknown>;
  return (
    Array.isArray(v.armada) &&
    Array.isArray(v.pelanggan) &&
    Array.isArray(v.layanan) &&
    Array.isArray(v.transaksi) &&
    Array.isArray(v.lokasi_gis) &&
    typeof v.metadata === "object" &&
    v.metadata !== null
  );
}

function requireAuth(request: NextRequest) {
  const token = request.cookies.get(SIM_SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

export async function GET(request: NextRequest) {
  const session = requireAuth(request);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak. Silakan masuk terlebih dahulu." },
      { status: 401, headers: NO_CACHE_HEADERS }
    );
  }

  const db = createInitialDatabase();
  const integrityErrors = validateDatabaseIntegrity(db);
  const financialReport = generateFinancialSummaryReport(db);
  const fleetReport = generateFleetUtilizationAndDecisionsReport(db);
  const scenarios = runAllFiveTestScenarios(db);

  return NextResponse.json(
    {
      status: integrityErrors.length === 0 ? "healthy" : "degraded",
      integrityErrors,
      database: db,
      reports: {
        financial: financialReport,
        fleet: fleetReport,
      },
      scenarios,
      serverTimestamp: new Date().toISOString(),
    },
    { status: 200, headers: NO_CACHE_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  const session = requireAuth(request);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak. Silakan masuk terlebih dahulu." },
      { status: 401, headers: NO_CACHE_HEADERS }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Body request harus berupa JSON yang valid." },
      { status: 400, headers: NO_CACHE_HEADERS }
    );
  }

  if (typeof rawBody !== "object" || rawBody === null || Array.isArray(rawBody)) {
    return NextResponse.json(
      { ok: false, error: "Body request harus berupa objek JSON yang valid." },
      { status: 400, headers: NO_CACHE_HEADERS }
    );
  }

  const body = rawBody as Record<string, unknown>;
  const action = typeof body.action === "string" ? body.action : "";

  if (action === "run-tests") {
    let candidateDb: SimDatabase;
    if (body.database === undefined) {
      candidateDb = createInitialDatabase();
    } else if (isSimDatabaseShape(body.database)) {
      candidateDb = body.database;
    } else {
      return NextResponse.json(
        {
          ok: false,
          error: "Struktur parameter database tidak valid (harus memuat 5 tabel & metadata).",
        },
        { status: 422, headers: NO_CACHE_HEADERS }
      );
    }
    const integrityErrors = validateDatabaseIntegrity(candidateDb);
    if (integrityErrors.length > 0) {
      return NextResponse.json(
        { ok: false, integrityErrors },
        { status: 422, headers: NO_CACHE_HEADERS }
      );
    }
    const scenarios = runAllFiveTestScenarios(candidateDb);
    return NextResponse.json(
      {
        ok: scenarios.every((s) => s.passed),
        scenarios,
        executedAt: new Date().toISOString(),
      },
      { status: 200, headers: NO_CACHE_HEADERS }
    );
  }

  if (action === "validate-backup") {
    const backupJson =
      typeof body.backupJson === "string" ? body.backupJson : "";
    if (!backupJson.trim()) {
      return NextResponse.json(
        { ok: false, error: "Parameter backupJson wajib diisi." },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }
    const result = parseAndVerifyBackupJson(backupJson);
    return NextResponse.json(result, {
      status: result.ok ? 200 : 422,
      headers: NO_CACHE_HEADERS,
    });
  }

  if (action === "export-backup") {
    let candidateDb: SimDatabase;
    if (body.database === undefined) {
      candidateDb = createInitialDatabase();
    } else if (isSimDatabaseShape(body.database)) {
      candidateDb = body.database;
    } else {
      return NextResponse.json(
        {
          ok: false,
          error: "Struktur parameter database tidak valid (harus memuat 5 tabel & metadata).",
        },
        { status: 422, headers: NO_CACHE_HEADERS }
      );
    }
    const integrityErrors = validateDatabaseIntegrity(candidateDb);
    if (integrityErrors.length > 0) {
      return NextResponse.json(
        { ok: false, integrityErrors },
        { status: 422, headers: NO_CACHE_HEADERS }
      );
    }
    const json = serializeBackupJson(candidateDb);
    return NextResponse.json(
      { ok: true, backupJson: json },
      { status: 200, headers: NO_CACHE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      ok: false,
      error:
        "Aksi tidak dikenali. Gunakan 'run-tests', 'validate-backup', atau 'export-backup'.",
    },
    { status: 400, headers: NO_CACHE_HEADERS }
  );
}
