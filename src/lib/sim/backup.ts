import { cloneDatabase, validateDatabaseIntegrity } from "./database";
import type {
  BackupEnvelope,
  BackupRestoreSummary,
  OperationResult,
  SimDatabase,
  ValidationError,
} from "./types";

/**
 * Deterministic 32-bit FNV-1a checksum in hex for detecting accidental corruption
 * or manual edits on backup JSON files.
 */
export function computeChecksum(payload: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i += 1) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0").toUpperCase();
}

export function createBackupEnvelope(
  db: SimDatabase,
  exportedAt = new Date().toISOString()
): BackupEnvelope {
  const snapshot = cloneDatabase(db);
  const serializedDb = JSON.stringify(snapshot);
  return {
    app: "fajartrans-sim-web",
    schemaVersion: snapshot.metadata.schemaVersion || "1.0.0",
    exportedAt,
    recordCounts: {
      armada: snapshot.armada.length,
      pelanggan: snapshot.pelanggan.length,
      layanan: snapshot.layanan.length,
      transaksi: snapshot.transaksi.length,
      lokasi_gis: snapshot.lokasi_gis.length,
    },
    checksum: computeChecksum(serializedDb),
    database: snapshot,
  };
}

export function serializeBackupJson(
  db: SimDatabase,
  exportedAt?: string
): string {
  return JSON.stringify(createBackupEnvelope(db, exportedAt), null, 2);
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Mem-parsing file cadangan JSON, memeriksa struktur 5 tabel, mengecek checksum,
 * dan menjalankan validasi penuh integritas referensial & formula sebelum dipulihkan.
 */
export function parseAndVerifyBackupJson(
  jsonText: string
): OperationResult<{ db: SimDatabase; summary: BackupRestoreSummary }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      errors: [
        {
          field: "backup_file",
          code: "INVALID_FORMAT",
          message: "Berkas cadangan bukan JSON yang valid (gagal parsing).",
        },
      ],
    };
  }

  if (!isObjectRecord(parsed)) {
    return {
      ok: false,
      errors: [
        {
          field: "backup_file",
          code: "INVALID_FORMAT",
          message: "Struktur akar berkas cadangan tidak valid.",
        },
      ],
    };
  }

  // Mendukung format BackupEnvelope maupun objek SimDatabase langsung
  let candidateDb: unknown;
  let exportedAt = new Date().toISOString();
  let schemaVersion = "1.0.0";
  let checksumValid = true;
  const warnings: string[] = [];

  if (parsed.app === "fajartrans-sim-web" && isObjectRecord(parsed.database)) {
    candidateDb = parsed.database;
    exportedAt =
      typeof parsed.exportedAt === "string" ? parsed.exportedAt : exportedAt;
    schemaVersion =
      typeof parsed.schemaVersion === "string"
        ? parsed.schemaVersion
        : schemaVersion;
    const expectedChecksum = computeChecksum(JSON.stringify(candidateDb));
    if (
      typeof parsed.checksum === "string" &&
      parsed.checksum.toUpperCase() !== expectedChecksum
    ) {
      checksumValid = false;
      warnings.push(
        `Checksum cadangan berbeda (tercatat ${parsed.checksum}, terhitung ${expectedChecksum}); berkas kemungkinan telah disunting manual.`
      );
    }
  } else {
    candidateDb = parsed;
    checksumValid = false;
    warnings.push(
      "Berkas tidak memakai amplop BackupEnvelope standar; validasi tetap dilanjutkan pada isi tabel."
    );
  }

  if (!isObjectRecord(candidateDb)) {
    return {
      ok: false,
      errors: [
        {
          field: "database",
          code: "INVALID_FORMAT",
          message: "Objek basis data tidak ditemukan di dalam berkas cadangan.",
        },
      ],
    };
  }

  const requiredArrays = [
    "armada",
    "pelanggan",
    "layanan",
    "transaksi",
    "lokasi_gis",
  ] as const;

  const structureErrors: ValidationError[] = [];
  for (const key of requiredArrays) {
    if (!Array.isArray(candidateDb[key])) {
      structureErrors.push({
        field: key,
        code: "INVALID_FORMAT",
        message: `Tabel '${key}' tidak ditemukan atau bukan array.`,
      });
    }
  }

  if (structureErrors.length > 0) {
    return { ok: false, errors: structureErrors };
  }

  const db = candidateDb as unknown as SimDatabase;
  if (!isObjectRecord(db.metadata)) {
    db.metadata = {
      schemaVersion,
      projectTitle: "SIM Fajar Trans Madiun",
      objectName: "Fajar Trans Madiun",
      generatedAt: exportedAt,
      dataNotice: "Dipulihkan dari berkas cadangan JSON.",
    };
  }

  const integrityErrors = validateDatabaseIntegrity(db);
  if (integrityErrors.length > 0) {
    return { ok: false, errors: integrityErrors };
  }

  const totalRevenue = db.transaksi
    .filter((t) => t.status_transaksi !== "Dibatalkan")
    .reduce((sum, t) => sum + t.total_biaya, 0);

  return {
    ok: true,
    warnings: warnings.length > 0 ? warnings : undefined,
    data: {
      db: cloneDatabase(db),
      summary: {
        exportedAt,
        schemaVersion,
        checksumValid,
        recordCounts: {
          armada: db.armada.length,
          pelanggan: db.pelanggan.length,
          layanan: db.layanan.length,
          transaksi: db.transaksi.length,
          lokasi_gis: db.lokasi_gis.length,
        },
        totalRevenue,
      },
    },
  };
}

function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Mengekspor tabel ke format CSV RFC-4180 dengan UTF-8 BOM agar terbaca rapi di Excel Windows.
 */
export function exportTableToCsv(
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): string {
  const lines: string[] = [headers.map(escapeCsvCell).join(",")];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(","));
  }
  return `\uFEFF${lines.join("\r\n")}`;
}
