import {
  calculateDaysBetween,
  calculateReservationFormula,
  isValidIsoDate,
  parseIsoDateUtc,
} from "./formula";
import type {
  ArmadaCategory,
  ArmadaRecord,
  ArmadaServiceMode,
  ArmadaStatus,
  OperationResult,
  PaymentStatus,
  PelangganRecord,
  PelangganSegment,
  SimDatabase,
  TransactionStatus,
  TransaksiInput,
  TransaksiRecord,
  ValidationError,
} from "./types";

const VALID_ARMADA_CATEGORIES: ArmadaCategory[] = [
  "City Car / Hatchback",
  "MPV Keluarga",
  "MPV Premium",
  "Minibus / Rombongan",
];

const VALID_SERVICE_MODES: ArmadaServiceMode[] = [
  "Lepas Kunci",
  "Dengan Supir",
];

const VALID_ARMADA_STATUSES: ArmadaStatus[] = [
  "Tersedia",
  "Disewa",
  "Perawatan",
];

const VALID_SEGMENTS: PelangganSegment[] = [
  "Individu",
  "Keluarga",
  "Korporat / Dinas",
  "Rombongan Wisata",
];

const VALID_TX_STATUSES: TransactionStatus[] = [
  "Pending",
  "Dikonfirmasi",
  "Berjalan",
  "Selesai",
  "Dibatalkan",
];

const VALID_PAYMENT_STATUSES: PaymentStatus[] = [
  "Belum Bayar",
  "DP 50%",
  "Lunas",
];

const VALID_GIS_CATEGORIES = [
  "Objek Utama",
  "Hub Transportasi",
  "Akses Tol & Logistik",
  "Destinasi Wisata",
  "Fasilitas Penunjang",
] as const;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function trimStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function cloneDatabase(db: SimDatabase): SimDatabase {
  return {
    metadata: { ...db.metadata },
    armada: db.armada.map((r) => ({ ...r })),
    pelanggan: db.pelanggan.map((r) => ({ ...r })),
    layanan: db.layanan.map((r) => ({ ...r })),
    transaksi: db.transaksi.map((r) => ({ ...r })),
    lokasi_gis: db.lokasi_gis.map((r) => ({ ...r })),
  };
}

export function generateNextArmadaCode(db: SimDatabase): string {
  const maxNum = db.armada.reduce((acc, item) => {
    const match = item.kode_armada.match(/^ARM-(\d+)$/);
    return match ? Math.max(acc, parseInt(match[1], 10)) : acc;
  }, 0);
  return `ARM-${String(maxNum + 1).padStart(2, "0")}`;
}

export function generateNextPelangganCode(db: SimDatabase): string {
  const maxNum = db.pelanggan.reduce((acc, item) => {
    const match = item.kode_pelanggan.match(/^PLG-(\d+)$/);
    return match ? Math.max(acc, parseInt(match[1], 10)) : acc;
  }, 0);
  return `PLG-${String(maxNum + 1).padStart(3, "0")}`;
}

export function generateNextTransaksiCode(
  db: SimDatabase,
  year = "2026"
): string {
  const pattern = new RegExp(`^TRX-${year}-(\\d+)$`);
  const maxNum = db.transaksi.reduce((acc, item) => {
    const match = item.kode_transaksi.match(pattern);
    return match ? Math.max(acc, parseInt(match[1], 10)) : acc;
  }, 0);
  return `TRX-${year}-${String(maxNum + 1).padStart(3, "0")}`;
}

export function validateArmadaInput(
  db: SimDatabase,
  input: ArmadaRecord,
  mode: "create" | "update"
): ValidationError[] {
  const errors: ValidationError[] = [];
  const kode = trimStr(input.kode_armada).toUpperCase();
  const nama = trimStr(input.nama_armada);
  const plat = trimStr(input.plat_nomor);

  if (!kode) {
    errors.push({
      field: "kode_armada",
      code: "REQUIRED_FIELD",
      message: "Kode armada wajib diisi (contoh: ARM-12).",
    });
  } else if (!/^ARM-[A-Z0-9-]+$/.test(kode)) {
    errors.push({
      field: "kode_armada",
      code: "INVALID_FORMAT",
      message: "Format kode armada harus diawali ARM- (contoh: ARM-12).",
    });
  } else {
    const exists = db.armada.some((a) => a.kode_armada === kode);
    if (mode === "create" && exists) {
      errors.push({
        field: "kode_armada",
        code: "DUPLICATE_PK",
        message: `Kode armada '${kode}' sudah terdaftar (pelanggaran Primary Key).`,
      });
    }
    if (mode === "update" && !exists) {
      errors.push({
        field: "kode_armada",
        code: "NOT_FOUND",
        message: `Kode armada '${kode}' tidak ditemukan untuk diperbarui.`,
      });
    }
  }

  if (nama.length < 2) {
    errors.push({
      field: "nama_armada",
      code: "REQUIRED_FIELD",
      message: "Nama armada wajib diisi minimal 2 karakter.",
    });
  }

  if (!VALID_ARMADA_CATEGORIES.includes(input.kategori)) {
    errors.push({
      field: "kategori",
      code: "INVALID_FORMAT",
      message: "Kategori armada tidak valid.",
    });
  }

  if (!VALID_SERVICE_MODES.includes(input.layanan_default)) {
    errors.push({
      field: "layanan_default",
      code: "INVALID_FORMAT",
      message: "Skema layanan default harus 'Lepas Kunci' atau 'Dengan Supir'.",
    });
  }

  if (
    !Number.isInteger(input.kapasitas_penumpang) ||
    input.kapasitas_penumpang < 1 ||
    input.kapasitas_penumpang > 35
  ) {
    errors.push({
      field: "kapasitas_penumpang",
      code: "OUT_OF_RANGE",
      message: "Kapasitas penumpang harus bilangan bulat antara 1 s.d. 35.",
    });
  }

  if (!Number.isFinite(input.tarif_harian) || input.tarif_harian <= 0) {
    errors.push({
      field: "tarif_harian",
      code: "OUT_OF_RANGE",
      message: "Tarif harian harus lebih besar dari Rp 0.",
    });
  }

  if (!VALID_ARMADA_STATUSES.includes(input.status_unit)) {
    errors.push({
      field: "status_unit",
      code: "INVALID_FORMAT",
      message: "Status unit harus Tersedia, Disewa, atau Perawatan.",
    });
  }

  if (plat.length < 4) {
    errors.push({
      field: "plat_nomor",
      code: "REQUIRED_FIELD",
      message: "Nomor polisi (plat nomor) wajib diisi minimal 4 karakter.",
    });
  }

  return errors;
}

export function upsertArmada(
  db: SimDatabase,
  input: ArmadaRecord,
  mode: "create" | "update"
): OperationResult<SimDatabase> {
  const normalized: ArmadaRecord = {
    ...input,
    kode_armada: trimStr(input.kode_armada).toUpperCase(),
    nama_armada: trimStr(input.nama_armada),
    plat_nomor: trimStr(input.plat_nomor).toUpperCase(),
    kapasitas_penumpang: Number(input.kapasitas_penumpang),
    tarif_harian: Math.round(Number(input.tarif_harian)),
    catatan: trimStr(input.catatan),
  };

  const errors = validateArmadaInput(db, normalized, mode);
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const next = cloneDatabase(db);
  if (mode === "create") {
    next.armada.push(normalized);
  } else {
    next.armada = next.armada.map((item) =>
      item.kode_armada === normalized.kode_armada ? normalized : item
    );
  }
  return { ok: true, data: next };
}

export function deleteArmada(
  db: SimDatabase,
  kode_armada: string
): OperationResult<SimDatabase> {
  const kode = trimStr(kode_armada).toUpperCase();
  const exists = db.armada.some((a) => a.kode_armada === kode);
  if (!exists) {
    return {
      ok: false,
      errors: [
        {
          field: "kode_armada",
          code: "NOT_FOUND",
          message: `Armada '${kode}' tidak ditemukan.`,
        },
      ],
    };
  }

  const referencedCount = db.transaksi.filter(
    (t) => t.kode_armada === kode
  ).length;
  if (referencedCount > 0) {
    return {
      ok: false,
      errors: [
        {
          field: "kode_armada",
          code: "FK_RESTRICT",
          message: `Penghapusan ditolak (Integritas Referensial RESTRICT): armada '${kode}' masih dirujuk oleh ${referencedCount} transaksi reservasi.`,
        },
      ],
    };
  }

  const next = cloneDatabase(db);
  next.armada = next.armada.filter((a) => a.kode_armada !== kode);
  return { ok: true, data: next };
}

export function validatePelangganInput(
  db: SimDatabase,
  input: PelangganRecord,
  mode: "create" | "update"
): ValidationError[] {
  const errors: ValidationError[] = [];
  const kode = trimStr(input.kode_pelanggan).toUpperCase();
  const nama = trimStr(input.nama_inisial);
  const kota = trimStr(input.kota_asal);
  const kontak = trimStr(input.no_kontak_anonim);

  if (!kode) {
    errors.push({
      field: "kode_pelanggan",
      code: "REQUIRED_FIELD",
      message: "Kode pelanggan wajib diisi (contoh: PLG-013).",
    });
  } else if (!/^PLG-[A-Z0-9-]+$/.test(kode)) {
    errors.push({
      field: "kode_pelanggan",
      code: "INVALID_FORMAT",
      message: "Format kode pelanggan harus diawali PLG- (contoh: PLG-013).",
    });
  } else {
    const exists = db.pelanggan.some((p) => p.kode_pelanggan === kode);
    if (mode === "create" && exists) {
      errors.push({
        field: "kode_pelanggan",
        code: "DUPLICATE_PK",
        message: `Kode pelanggan '${kode}' sudah terdaftar (pelanggaran Primary Key).`,
      });
    }
    if (mode === "update" && !exists) {
      errors.push({
        field: "kode_pelanggan",
        code: "NOT_FOUND",
        message: `Kode pelanggan '${kode}' tidak ditemukan.`,
      });
    }
  }

  if (nama.length < 2) {
    errors.push({
      field: "nama_inisial",
      code: "REQUIRED_FIELD",
      message: "Nama inisial pelanggan wajib diisi minimal 2 karakter.",
    });
  }

  if (!VALID_SEGMENTS.includes(input.segmen)) {
    errors.push({
      field: "segmen",
      code: "INVALID_FORMAT",
      message: "Segmen pelanggan tidak valid.",
    });
  }

  if (kota.length < 2) {
    errors.push({
      field: "kota_asal",
      code: "REQUIRED_FIELD",
      message: "Kota asal wajib diisi.",
    });
  }

  if (kontak.length < 6) {
    errors.push({
      field: "no_kontak_anonim",
      code: "REQUIRED_FIELD",
      message: "Kontak anonim wajib diisi minimal 6 karakter.",
    });
  }

  if (!isValidIsoDate(trimStr(input.tanggal_daftar))) {
    errors.push({
      field: "tanggal_daftar",
      code: "INVALID_FORMAT",
      message: "Tanggal daftar harus valid dengan format YYYY-MM-DD.",
    });
  }

  return errors;
}

export function upsertPelanggan(
  db: SimDatabase,
  input: PelangganRecord,
  mode: "create" | "update"
): OperationResult<SimDatabase> {
  const normalized: PelangganRecord = {
    ...input,
    kode_pelanggan: trimStr(input.kode_pelanggan).toUpperCase(),
    nama_inisial: trimStr(input.nama_inisial),
    kota_asal: trimStr(input.kota_asal),
    no_kontak_anonim: trimStr(input.no_kontak_anonim),
    tanggal_daftar: trimStr(input.tanggal_daftar),
  };

  const errors = validatePelangganInput(db, normalized, mode);
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const next = cloneDatabase(db);
  if (mode === "create") {
    next.pelanggan.push(normalized);
  } else {
    next.pelanggan = next.pelanggan.map((item) =>
      item.kode_pelanggan === normalized.kode_pelanggan ? normalized : item
    );
  }
  return { ok: true, data: next };
}

export function deletePelanggan(
  db: SimDatabase,
  kode_pelanggan: string
): OperationResult<SimDatabase> {
  const kode = trimStr(kode_pelanggan).toUpperCase();
  const exists = db.pelanggan.some((p) => p.kode_pelanggan === kode);
  if (!exists) {
    return {
      ok: false,
      errors: [
        {
          field: "kode_pelanggan",
          code: "NOT_FOUND",
          message: `Pelanggan '${kode}' tidak ditemukan.`,
        },
      ],
    };
  }

  const referencedCount = db.transaksi.filter(
    (t) => t.kode_pelanggan === kode
  ).length;
  if (referencedCount > 0) {
    return {
      ok: false,
      errors: [
        {
          field: "kode_pelanggan",
          code: "FK_RESTRICT",
          message: `Penghapusan ditolak (Integritas Referensial RESTRICT): pelanggan '${kode}' masih dirujuk oleh ${referencedCount} transaksi reservasi.`,
        },
      ],
    };
  }

  const next = cloneDatabase(db);
  next.pelanggan = next.pelanggan.filter((p) => p.kode_pelanggan !== kode);
  return { ok: true, data: next };
}

export function validateTransaksiInput(
  db: SimDatabase,
  input: TransaksiInput,
  mode: "create" | "update"
): ValidationError[] {
  const errors: ValidationError[] = [];

  const kodeTx = trimStr(input.kode_transaksi).toUpperCase();
  const kodePlg = trimStr(input.kode_pelanggan).toUpperCase();
  const kodeArm = trimStr(input.kode_armada).toUpperCase();
  const kodeLyn = trimStr(input.kode_layanan).toUpperCase();
  const tujuan = trimStr(input.tujuan_wisata);
  const tglPesan = trimStr(input.tanggal_pesan);
  const tglMulai = trimStr(input.tanggal_mulai);
  const tglSelesai = trimStr(input.tanggal_selesai);

  // 1. Primary Key check
  if (!kodeTx) {
    errors.push({
      field: "kode_transaksi",
      code: "REQUIRED_FIELD",
      message: "Kode transaksi wajib diisi (contoh: TRX-2026-025).",
    });
  } else {
    const exists = db.transaksi.some((t) => t.kode_transaksi === kodeTx);
    if (mode === "create" && exists) {
      errors.push({
        field: "kode_transaksi",
        code: "DUPLICATE_PK",
        message: `Kode transaksi '${kodeTx}' sudah ada (pelanggaran Primary Key).`,
      });
    }
    if (mode === "update" && !exists) {
      errors.push({
        field: "kode_transaksi",
        code: "NOT_FOUND",
        message: `Kode transaksi '${kodeTx}' tidak ditemukan untuk diperbarui.`,
      });
    }
  }

  // 2. Foreign Key Referential Integrity checks
  if (!kodePlg) {
    errors.push({
      field: "kode_pelanggan",
      code: "REQUIRED_FIELD",
      message: "Kode pelanggan wajib dipilih/diisi.",
    });
  } else if (!db.pelanggan.some((p) => p.kode_pelanggan === kodePlg)) {
    errors.push({
      field: "kode_pelanggan",
      code: "FK_VIOLATION",
      message: `Pelanggaran Integritas Referensial (FK): kode pelanggan '${kodePlg}' tidak ditemukan di tabel master pelanggan.`,
    });
  }

  const matchedArmada = db.armada.find((a) => a.kode_armada === kodeArm);
  if (!kodeArm) {
    errors.push({
      field: "kode_armada",
      code: "REQUIRED_FIELD",
      message: "Kode armada wajib dipilih/diisi.",
    });
  } else if (!matchedArmada) {
    errors.push({
      field: "kode_armada",
      code: "FK_VIOLATION",
      message: `Pelanggaran Integritas Referensial (FK): kode armada '${kodeArm}' tidak ditemukan di tabel master armada.`,
    });
  }

  if (!kodeLyn) {
    errors.push({
      field: "kode_layanan",
      code: "REQUIRED_FIELD",
      message: "Kode layanan wajib dipilih/diisi.",
    });
  } else if (!db.layanan.some((l) => l.kode_layanan === kodeLyn)) {
    errors.push({
      field: "kode_layanan",
      code: "FK_VIOLATION",
      message: `Pelanggaran Integritas Referensial (FK): kode layanan '${kodeLyn}' tidak ditemukan di tabel master layanan.`,
    });
  }

  // 3. Date & duration validation
  if (!isValidIsoDate(tglPesan)) {
    errors.push({
      field: "tanggal_pesan",
      code: "INVALID_FORMAT",
      message: "Tanggal pesan tidak valid (gunakan format YYYY-MM-DD).",
    });
  }
  if (!isValidIsoDate(tglMulai)) {
    errors.push({
      field: "tanggal_mulai",
      code: "INVALID_FORMAT",
      message: "Tanggal mulai sewa tidak valid (gunakan format YYYY-MM-DD).",
    });
  }
  if (!isValidIsoDate(tglSelesai)) {
    errors.push({
      field: "tanggal_selesai",
      code: "INVALID_FORMAT",
      message: "Tanggal selesai sewa tidak valid (gunakan format YYYY-MM-DD).",
    });
  }

  const durasi = Number(input.durasi_hari);
  if (!Number.isInteger(durasi) || durasi < 1 || durasi > 30) {
    errors.push({
      field: "durasi_hari",
      code: "OUT_OF_RANGE",
      message: "Durasi sewa harus bilangan bulat antara 1 s.d. 30 hari.",
    });
  }

  if (isValidIsoDate(tglMulai) && isValidIsoDate(tglSelesai)) {
    const diffDays = calculateDaysBetween(tglMulai, tglSelesai);
    if (diffDays <= 0) {
      errors.push({
        field: "tanggal_selesai",
        code: "OUT_OF_RANGE",
        message: "Tanggal selesai harus lebih besar dari tanggal mulai sewa.",
      });
    } else if (Number.isInteger(durasi) && durasi >= 1 && diffDays !== durasi) {
      errors.push({
        field: "durasi_hari",
        code: "OUT_OF_RANGE",
        message: `Durasi (${durasi} hari) tidak cocok dengan selisih tanggal mulai dan selesai (${diffDays} hari).`,
      });
    }
  }

  // 4. Monetary & discount rules
  const tarif =
    input.tarif_harian_snapshot !== undefined
      ? Number(input.tarif_harian_snapshot)
      : matchedArmada?.tarif_harian ?? 0;

  if (matchedArmada && (!Number.isFinite(tarif) || tarif <= 0)) {
    errors.push({
      field: "tarif_harian_snapshot",
      code: "OUT_OF_RANGE",
      message: "Tarif harian harus bernilai lebih dari Rp 0.",
    });
  }

  const biayaTambahan = Number(input.biaya_tambahan);
  if (!Number.isFinite(biayaTambahan) || biayaTambahan < 0) {
    errors.push({
      field: "biaya_tambahan",
      code: "OUT_OF_RANGE",
      message: "Biaya tambahan tidak boleh bernilai negatif (< Rp 0).",
    });
  }

  const diskon = Number(input.diskon_persen);
  if (!Number.isFinite(diskon) || diskon < 0 || diskon > 30) {
    errors.push({
      field: "diskon_persen",
      code: "OUT_OF_RANGE",
      message: "Diskon harus berada pada rentang 0% s.d. 30%.",
    });
  }

  // 5. Required text & enums
  if (tujuan.length < 3) {
    errors.push({
      field: "tujuan_wisata",
      code: "REQUIRED_FIELD",
      message: "Tujuan perjalanan / destinasi wisata wajib diisi (minimal 3 karakter).",
    });
  }

  if (!VALID_TX_STATUSES.includes(input.status_transaksi)) {
    errors.push({
      field: "status_transaksi",
      code: "INVALID_FORMAT",
      message: "Status transaksi tidak valid.",
    });
  }

  if (!VALID_PAYMENT_STATUSES.includes(input.status_pembayaran)) {
    errors.push({
      field: "status_pembayaran",
      code: "INVALID_FORMAT",
      message: "Status pembayaran tidak valid.",
    });
  }

  // 6. Schedule conflict prevention (non-cancelled reservations for the same armada)
  if (
    matchedArmada &&
    input.status_transaksi !== "Dibatalkan" &&
    isValidIsoDate(tglMulai) &&
    isValidIsoDate(tglSelesai) &&
    calculateDaysBetween(tglMulai, tglSelesai) > 0
  ) {
    const startMs = parseIsoDateUtc(tglMulai);
    const endMs = parseIsoDateUtc(tglSelesai);
    const conflicting = db.transaksi.find((existing) => {
      if (mode === "update" && existing.kode_transaksi === kodeTx) return false;
      if (existing.kode_armada !== kodeArm) return false;
      if (existing.status_transaksi === "Dibatalkan") return false;
      const existStart = parseIsoDateUtc(existing.tanggal_mulai);
      const existEnd = parseIsoDateUtc(existing.tanggal_selesai);
      return startMs < existEnd && existStart < endMs;
    });

    if (conflicting) {
      errors.push({
        field: "tanggal_mulai",
        code: "SCHEDULE_CONFLICT",
        message: `Bentrok jadwal armada '${kodeArm}' (${matchedArmada.nama_armada}): sudah dipesan pada transaksi ${conflicting.kode_transaksi} (${conflicting.tanggal_mulai} s.d. ${conflicting.tanggal_selesai}).`,
      });
    }
  }

  return errors;
}

export function upsertTransaksi(
  db: SimDatabase,
  input: TransaksiInput,
  mode: "create" | "update"
): OperationResult<{ db: SimDatabase; record: TransaksiRecord }> {
  const errors = validateTransaksiInput(db, input, mode);
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const kodeArm = trimStr(input.kode_armada).toUpperCase();
  const matchedArmada = db.armada.find((a) => a.kode_armada === kodeArm)!;
  const tarif =
    input.tarif_harian_snapshot !== undefined && input.tarif_harian_snapshot > 0
      ? Math.round(Number(input.tarif_harian_snapshot))
      : matchedArmada.tarif_harian;

  const calc = calculateReservationFormula({
    tarif_harian: tarif,
    durasi_hari: Number(input.durasi_hari),
    biaya_tambahan: Math.round(Number(input.biaya_tambahan)),
    diskon_persen: Number(input.diskon_persen),
  });

  const record: TransaksiRecord = {
    kode_transaksi: trimStr(input.kode_transaksi).toUpperCase(),
    tanggal_pesan: trimStr(input.tanggal_pesan),
    tanggal_mulai: trimStr(input.tanggal_mulai),
    tanggal_selesai: trimStr(input.tanggal_selesai),
    durasi_hari: Number(input.durasi_hari),
    kode_pelanggan: trimStr(input.kode_pelanggan).toUpperCase(),
    kode_armada: kodeArm,
    kode_layanan: trimStr(input.kode_layanan).toUpperCase(),
    tarif_harian_snapshot: tarif,
    biaya_tambahan: calc.biaya_tambahan,
    diskon_persen: calc.diskon_persen,
    subtotal: calc.subtotal,
    nominal_diskon: calc.nominal_diskon,
    total_biaya: calc.total_biaya,
    status_transaksi: input.status_transaksi,
    status_pembayaran: input.status_pembayaran,
    tujuan_wisata: trimStr(input.tujuan_wisata),
    sumber_data: input.sumber_data ?? "Input Uji Langsung",
    catatan: trimStr(input.catatan),
  };

  const next = cloneDatabase(db);
  if (mode === "create") {
    next.transaksi.push(record);
  } else {
    next.transaksi = next.transaksi.map((t) =>
      t.kode_transaksi === record.kode_transaksi ? record : t
    );
  }

  return { ok: true, data: { db: next, record } };
}

export function deleteTransaksi(
  db: SimDatabase,
  kode_transaksi: string
): OperationResult<SimDatabase> {
  const kode = trimStr(kode_transaksi).toUpperCase();
  const exists = db.transaksi.some((t) => t.kode_transaksi === kode);
  if (!exists) {
    return {
      ok: false,
      errors: [
        {
          field: "kode_transaksi",
          code: "NOT_FOUND",
          message: `Transaksi '${kode}' tidak ditemukan.`,
        },
      ],
    };
  }
  const next = cloneDatabase(db);
  next.transaksi = next.transaksi.filter((t) => t.kode_transaksi !== kode);
  return { ok: true, data: next };
}

export function updateTransaksiStatus(
  db: SimDatabase,
  kode_transaksi: string,
  status_transaksi: TransactionStatus,
  status_pembayaran: PaymentStatus
): OperationResult<SimDatabase> {
  const existing = db.transaksi.find(
    (t) => t.kode_transaksi === trimStr(kode_transaksi).toUpperCase()
  );
  if (!existing) {
    return {
      ok: false,
      errors: [
        {
          field: "kode_transaksi",
          code: "NOT_FOUND",
          message: `Transaksi '${kode_transaksi}' tidak ditemukan.`,
        },
      ],
    };
  }

  const res = upsertTransaksi(
    db,
    {
      ...existing,
      status_transaksi,
      status_pembayaran,
    },
    "update"
  );
  if (!res.ok) return res;
  return { ok: true, data: res.data.db };
}

/**
 * Memeriksa kesehatan seluruh basis data secara ketat:
 * - Validitas struktur objek setiap baris (tahan terhadap null/malformed payload)
 * - Keunikan Primary Key pada 5 tabel
 * - Validasi tipe, enum, rentang, & format tanggal pada tabel master, spasial, dan transaksi
 * - Integritas Referensial seluruh Foreign Key di tabel transaksi_reservasi
 * - Konsistensi hasil formula (subtotal, nominal_diskon, total_biaya)
 * - Validitas tanggal, durasi, & pencegahan bentrok jadwal antar-transaksi aktif
 */
export function validateDatabaseIntegrity(db: SimDatabase): ValidationError[] {
  const errors: ValidationError[] = [];

  if (
    !isPlainObject(db) ||
    !Array.isArray(db.armada) ||
    !Array.isArray(db.pelanggan) ||
    !Array.isArray(db.layanan) ||
    !Array.isArray(db.transaksi) ||
    !Array.isArray(db.lokasi_gis)
  ) {
    return [
      {
        field: "database",
        code: "INVALID_FORMAT",
        message: "Struktur objek basis data tidak valid (harus memuat 5 array tabel).",
      },
    ];
  }

  const checkUnique = <T,>(
    rows: T[],
    getKey: (row: Record<string, unknown>) => string,
    tableName: string
  ) => {
    const seen = new Set<string>();
    rows.forEach((row, idx) => {
      if (!isPlainObject(row)) {
        errors.push({
          field: `${tableName}[${idx}]`,
          code: "INVALID_FORMAT",
          message: `Baris indeks ${idx} pada tabel ${tableName} bukan objek valid.`,
        });
        return;
      }
      const key = getKey(row);
      if (!key) {
        errors.push({
          field: `${tableName}[${idx}]`,
          code: "REQUIRED_FIELD",
          message: `Primary Key kosong ditemukan pada tabel ${tableName} baris ${idx + 1}.`,
        });
      } else if (seen.has(key)) {
        errors.push({
          field: `${tableName}.${key}`,
          code: "DUPLICATE_PK",
          message: `Duplikasi Primary Key '${key}' pada tabel ${tableName}.`,
        });
      } else {
        seen.add(key);
      }
    });
    return seen;
  };

  const armadaKeys = checkUnique(
    db.armada,
    (r) => trimStr(r.kode_armada),
    "armada"
  );
  const pelangganKeys = checkUnique(
    db.pelanggan,
    (r) => trimStr(r.kode_pelanggan),
    "pelanggan"
  );
  const layananKeys = checkUnique(
    db.layanan,
    (r) => trimStr(r.kode_layanan),
    "layanan"
  );
  checkUnique(
    db.transaksi,
    (r) => trimStr(r.kode_transaksi),
    "transaksi_reservasi"
  );
  checkUnique(db.lokasi_gis, (r) => trimStr(r.kode_lokasi), "lokasi_gis");

  // Validasi domain baris master armada
  for (const raw of db.armada) {
    if (!isPlainObject(raw)) continue;
    const arm = raw as unknown as ArmadaRecord;
    const key = trimStr(arm.kode_armada) || "(tanpa kode)";
    if (trimStr(arm.nama_armada).length < 2) {
      errors.push({
        field: `armada.${key}.nama_armada`,
        code: "REQUIRED_FIELD",
        message: `Nama armada pada '${key}' wajib minimal 2 karakter.`,
      });
    }
    if (!VALID_ARMADA_CATEGORIES.includes(arm.kategori)) {
      errors.push({
        field: `armada.${key}.kategori`,
        code: "INVALID_FORMAT",
        message: `Kategori armada '${String(arm.kategori)}' pada '${key}' tidak valid.`,
      });
    }
    if (!VALID_SERVICE_MODES.includes(arm.layanan_default)) {
      errors.push({
        field: `armada.${key}.layanan_default`,
        code: "INVALID_FORMAT",
        message: `Skema layanan default pada '${key}' tidak valid.`,
      });
    }
    if (
      typeof arm.kapasitas_penumpang !== "number" ||
      !Number.isInteger(arm.kapasitas_penumpang) ||
      arm.kapasitas_penumpang < 1 ||
      arm.kapasitas_penumpang > 35
    ) {
      errors.push({
        field: `armada.${key}.kapasitas_penumpang`,
        code: "OUT_OF_RANGE",
        message: `Kapasitas penumpang pada '${key}' harus bilangan bulat 1..35.`,
      });
    }
    if (
      typeof arm.tarif_harian !== "number" ||
      !Number.isFinite(arm.tarif_harian) ||
      arm.tarif_harian <= 0
    ) {
      errors.push({
        field: `armada.${key}.tarif_harian`,
        code: "OUT_OF_RANGE",
        message: `Tarif harian pada '${key}' harus lebih besar dari Rp 0.`,
      });
    }
    if (!VALID_ARMADA_STATUSES.includes(arm.status_unit)) {
      errors.push({
        field: `armada.${key}.status_unit`,
        code: "INVALID_FORMAT",
        message: `Status unit '${String(arm.status_unit)}' pada '${key}' tidak valid.`,
      });
    }
    if (trimStr(arm.plat_nomor).length < 4) {
      errors.push({
        field: `armada.${key}.plat_nomor`,
        code: "REQUIRED_FIELD",
        message: `Plat nomor pada '${key}' wajib minimal 4 karakter.`,
      });
    }
  }

  // Validasi domain baris master pelanggan
  for (const raw of db.pelanggan) {
    if (!isPlainObject(raw)) continue;
    const plg = raw as unknown as PelangganRecord;
    const key = trimStr(plg.kode_pelanggan) || "(tanpa kode)";
    if (trimStr(plg.nama_inisial).length < 2) {
      errors.push({
        field: `pelanggan.${key}.nama_inisial`,
        code: "REQUIRED_FIELD",
        message: `Nama inisial pelanggan '${key}' wajib minimal 2 karakter.`,
      });
    }
    if (!VALID_SEGMENTS.includes(plg.segmen)) {
      errors.push({
        field: `pelanggan.${key}.segmen`,
        code: "INVALID_FORMAT",
        message: `Segmen pelanggan '${String(plg.segmen)}' pada '${key}' tidak valid.`,
      });
    }
    if (trimStr(plg.kota_asal).length < 2) {
      errors.push({
        field: `pelanggan.${key}.kota_asal`,
        code: "REQUIRED_FIELD",
        message: `Kota asal pada pelanggan '${key}' wajib diisi.`,
      });
    }
    if (trimStr(plg.no_kontak_anonim).length < 6) {
      errors.push({
        field: `pelanggan.${key}.no_kontak_anonim`,
        code: "REQUIRED_FIELD",
        message: `Kontak anonim pada pelanggan '${key}' wajib minimal 6 karakter.`,
      });
    }
    if (!isValidIsoDate(trimStr(plg.tanggal_daftar))) {
      errors.push({
        field: `pelanggan.${key}.tanggal_daftar`,
        code: "INVALID_FORMAT",
        message: `Tanggal daftar pada pelanggan '${key}' bukan tanggal ISO valid.`,
      });
    }
  }

  // Validasi domain baris master layanan
  for (const raw of db.layanan) {
    if (!isPlainObject(raw)) continue;
    const key = trimStr(raw.kode_layanan) || "(tanpa kode)";
    if (trimStr(raw.nama_layanan).length < 2) {
      errors.push({
        field: `layanan.${key}.nama_layanan`,
        code: "REQUIRED_FIELD",
        message: `Nama layanan pada '${key}' wajib diisi.`,
      });
    }
    if (
      typeof raw.biaya_supir_harian !== "number" ||
      !Number.isFinite(raw.biaya_supir_harian) ||
      raw.biaya_supir_harian < 0
    ) {
      errors.push({
        field: `layanan.${key}.biaya_supir_harian`,
        code: "OUT_OF_RANGE",
        message: `Biaya supir harian pada layanan '${key}' tidak boleh negatif.`,
      });
    }
  }

  // Validasi domain baris spasial lokasi_gis
  for (const raw of db.lokasi_gis) {
    if (!isPlainObject(raw)) continue;
    const key = trimStr(raw.kode_lokasi) || "(tanpa kode)";
    if (trimStr(raw.nama_lokasi).length < 2) {
      errors.push({
        field: `lokasi_gis.${key}.nama_lokasi`,
        code: "REQUIRED_FIELD",
        message: `Nama lokasi pada '${key}' wajib diisi.`,
      });
    }
    if (
      !(VALID_GIS_CATEGORIES as readonly string[]).includes(
        String(raw.kategori)
      )
    ) {
      errors.push({
        field: `lokasi_gis.${key}.kategori`,
        code: "INVALID_FORMAT",
        message: `Kategori lokasi GIS '${String(raw.kategori)}' pada '${key}' tidak valid.`,
      });
    }
    if (
      typeof raw.latitude !== "number" ||
      !Number.isFinite(raw.latitude) ||
      raw.latitude < -90 ||
      raw.latitude > 90
    ) {
      errors.push({
        field: `lokasi_gis.${key}.latitude`,
        code: "OUT_OF_RANGE",
        message: `Latitude pada lokasi '${key}' harus berada pada rentang -90..90.`,
      });
    }
    if (
      typeof raw.longitude !== "number" ||
      !Number.isFinite(raw.longitude) ||
      raw.longitude < -180 ||
      raw.longitude > 180
    ) {
      errors.push({
        field: `lokasi_gis.${key}.longitude`,
        code: "OUT_OF_RANGE",
        message: `Longitude pada lokasi '${key}' harus berada pada rentang -180..180.`,
      });
    }
  }

  // Validasi FK, domain, tanggal, formula, dan bentrok jadwal transaksi_reservasi
  const validActiveTx: TransaksiRecord[] = [];
  for (const raw of db.transaksi) {
    if (!isPlainObject(raw)) continue;
    const tx = raw as unknown as TransaksiRecord;
    const txKey = trimStr(tx.kode_transaksi) || "(tanpa kode)";

    if (!pelangganKeys.has(trimStr(tx.kode_pelanggan))) {
      errors.push({
        field: `transaksi.${txKey}.kode_pelanggan`,
        code: "FK_VIOLATION",
        message: `Transaksi ${txKey} merujuk kode_pelanggan '${String(tx.kode_pelanggan)}' yang tidak ada.`,
      });
    }
    if (!armadaKeys.has(trimStr(tx.kode_armada))) {
      errors.push({
        field: `transaksi.${txKey}.kode_armada`,
        code: "FK_VIOLATION",
        message: `Transaksi ${txKey} merujuk kode_armada '${String(tx.kode_armada)}' yang tidak ada.`,
      });
    }
    if (!layananKeys.has(trimStr(tx.kode_layanan))) {
      errors.push({
        field: `transaksi.${txKey}.kode_layanan`,
        code: "FK_VIOLATION",
        message: `Transaksi ${txKey} merujuk kode_layanan '${String(tx.kode_layanan)}' yang tidak ada.`,
      });
    }

    if (!isValidIsoDate(trimStr(tx.tanggal_pesan))) {
      errors.push({
        field: `transaksi.${txKey}.tanggal_pesan`,
        code: "INVALID_FORMAT",
        message: `Tanggal pesan pada ${txKey} bukan tanggal ISO valid.`,
      });
    }
    if (
      typeof tx.durasi_hari !== "number" ||
      !Number.isInteger(tx.durasi_hari) ||
      tx.durasi_hari < 1 ||
      tx.durasi_hari > 30
    ) {
      errors.push({
        field: `transaksi.${txKey}.durasi_hari`,
        code: "OUT_OF_RANGE",
        message: `Durasi ${txKey} harus bilangan bulat antara 1 s.d. 30 hari.`,
      });
    }
    if (
      typeof tx.tarif_harian_snapshot !== "number" ||
      !Number.isFinite(tx.tarif_harian_snapshot) ||
      tx.tarif_harian_snapshot <= 0
    ) {
      errors.push({
        field: `transaksi.${txKey}.tarif_harian_snapshot`,
        code: "OUT_OF_RANGE",
        message: `Tarif harian snapshot pada ${txKey} harus > Rp 0.`,
      });
    }
    if (
      typeof tx.biaya_tambahan !== "number" ||
      !Number.isFinite(tx.biaya_tambahan) ||
      tx.biaya_tambahan < 0
    ) {
      errors.push({
        field: `transaksi.${txKey}.biaya_tambahan`,
        code: "OUT_OF_RANGE",
        message: `Biaya tambahan pada ${txKey} tidak boleh negatif.`,
      });
    }
    if (
      typeof tx.diskon_persen !== "number" ||
      !Number.isFinite(tx.diskon_persen) ||
      tx.diskon_persen < 0 ||
      tx.diskon_persen > 30
    ) {
      errors.push({
        field: `transaksi.${txKey}.diskon_persen`,
        code: "OUT_OF_RANGE",
        message: `Diskon pada ${txKey} harus berada pada rentang 0% s.d. 30%.`,
      });
    }
    if (!VALID_TX_STATUSES.includes(tx.status_transaksi)) {
      errors.push({
        field: `transaksi.${txKey}.status_transaksi`,
        code: "INVALID_FORMAT",
        message: `Status transaksi '${String(tx.status_transaksi)}' pada ${txKey} tidak valid.`,
      });
    }
    if (!VALID_PAYMENT_STATUSES.includes(tx.status_pembayaran)) {
      errors.push({
        field: `transaksi.${txKey}.status_pembayaran`,
        code: "INVALID_FORMAT",
        message: `Status pembayaran '${String(tx.status_pembayaran)}' pada ${txKey} tidak valid.`,
      });
    }
    if (trimStr(tx.tujuan_wisata).length < 3) {
      errors.push({
        field: `transaksi.${txKey}.tujuan_wisata`,
        code: "REQUIRED_FIELD",
        message: `Tujuan wisata pada ${txKey} wajib minimal 3 karakter.`,
      });
    }

    const expected = calculateReservationFormula({
      tarif_harian: tx.tarif_harian_snapshot,
      durasi_hari: tx.durasi_hari,
      biaya_tambahan: tx.biaya_tambahan,
      diskon_persen: tx.diskon_persen,
    });
    if (
      tx.subtotal !== expected.subtotal ||
      tx.nominal_diskon !== expected.nominal_diskon ||
      tx.total_biaya !== expected.total_biaya
    ) {
      errors.push({
        field: `transaksi.${txKey}.total_biaya`,
        code: "INTEGRITY_ERROR",
        message: `Ketidaksesuaian formula pada ${txKey}: tersimpan ${tx.total_biaya}, seharusnya ${expected.total_biaya}.`,
      });
    }

    const tglMulai = trimStr(tx.tanggal_mulai);
    const tglSelesai = trimStr(tx.tanggal_selesai);
    const diff = calculateDaysBetween(tglMulai, tglSelesai);
    if (Number.isNaN(diff) || diff !== tx.durasi_hari) {
      errors.push({
        field: `transaksi.${txKey}.durasi_hari`,
        code: "INTEGRITY_ERROR",
        message: `Durasi ${txKey} (${tx.durasi_hari}) tidak sesuai rentang tanggal (${tglMulai} s.d. ${tglSelesai}).`,
      });
    } else if (tx.status_transaksi !== "Dibatalkan" && diff > 0) {
      validActiveTx.push(tx);
    }
  }

  // Periksa bentrok jadwal antar-transaksi aktif pada armada yang sama
  for (let i = 0; i < validActiveTx.length; i += 1) {
    for (let j = i + 1; j < validActiveTx.length; j += 1) {
      const a = validActiveTx[i];
      const b = validActiveTx[j];
      if (a.kode_armada !== b.kode_armada) continue;
      const startA = parseIsoDateUtc(a.tanggal_mulai);
      const endA = parseIsoDateUtc(a.tanggal_selesai);
      const startB = parseIsoDateUtc(b.tanggal_mulai);
      const endB = parseIsoDateUtc(b.tanggal_selesai);
      if (startA < endB && startB < endA) {
        errors.push({
          field: `transaksi.${b.kode_transaksi}.tanggal_mulai`,
          code: "SCHEDULE_CONFLICT",
          message: `Bentrok jadwal armada '${a.kode_armada}' antara ${a.kode_transaksi} (${a.tanggal_mulai}–${a.tanggal_selesai}) dan ${b.kode_transaksi} (${b.tanggal_mulai}–${b.tanggal_selesai}).`,
        });
      }
    }
  }

  return errors;
}
