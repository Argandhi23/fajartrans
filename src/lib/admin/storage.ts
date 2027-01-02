import {
  createDefaultInvoiceSettings,
  createEmptyRentalData,
  DEFAULT_JAM_BERANGKAT,
  DEFAULT_JAM_PULANG,
  normalizeTimeHm,
} from "./logic";
import type {
  ArmadaItem,
  InvoiceSettings,
  KontrakItem,
  RentalData,
  SewaItem,
  StorageMode,
} from "./types";
import {
  checkMemoryLoginRateLimit,
  clearMemoryLoginRateLimit,
  revokeSessionJti,
  verifySessionToken,
  type AdminSessionPayload,
  type RateLimitVerdict,
} from "./auth";

interface SupabaseConfig {
  url: string;
  secretKey: string;
}

interface VehicleRow {
  id: string;
  nama: string;
  plat_nomor: string;
  warna?: string | null;
  kategori: ArmadaItem["kategori"];
  tipe_default: ArmadaItem["tipeDefault"];
  tarif_harian: number;
  kondisi: ArmadaItem["kondisi"];
  catatan: string;
  created_at: string;
}

interface RentalRow {
  id: string;
  armada_id: string;
  nama_penyewa: string;
  instansi_penyewa: string;
  alamat_penyewa: string;
  no_wa: string;
  tanggal_mulai: string;
  jam_mulai: string;
  tanggal_selesai: string;
  jam_selesai: string;
  durasi_hari: number;
  tipe_sewa: SewaItem["tipeSewa"];
  tarif_harian: number;
  biaya_tambahan: number;
  keterangan_tambahan: string;
  diskon_nominal: number;
  total_biaya: number;
  jumlah_bayar: number;
  metode_bayar: string;
  status: SewaItem["status"];
  tujuan: string;
  catatan: string;
  created_at: string;
  updated_at: string;
}

interface ContractRow {
  id: string;
  armada_id: string;
  nama_pihak: string;
  alamat_pihak: string;
  pic_nama: string;
  no_wa: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  durasi_bulan: number;
  tarif_bulanan: number;
  total_nilai: number;
  jumlah_bayar: number;
  metode_bayar: string;
  status: KontrakItem["status"];
  catatan: string;
  created_at: string;
  updated_at: string;
}

interface InvoiceSettingsRow {
  id: string;
  company_name: string;
  company_tagline: string;
  company_address: string;
  company_phone: string;
  company_email: string;
  company_npwp: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  signer_name: string;
  signer_title: string;
  invoice_notes: string;
  payment_terms: string;
  updated_at: string;
}

function getSupabaseConfig(): SupabaseConfig | null {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const secretKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ""
  ).trim();
  if (!url || !secretKey) return null;
  return { url, secretKey };
}

export function getStorageMode(): StorageMode {
  return getSupabaseConfig() ? "supabase" : "local";
}

function toArmadaItem(row: VehicleRow): ArmadaItem {
  return {
    id: row.id,
    nama: row.nama,
    platNomor: row.plat_nomor ?? "",
    warna: row.warna ?? "",
    kategori: row.kategori,
    tipeDefault: row.tipe_default,
    tarifHarian: Number(row.tarif_harian),
    kondisi: row.kondisi,
    catatan: row.catatan ?? "",
    createdAt: row.created_at,
  };
}

function toVehicleRow(item: ArmadaItem): VehicleRow {
  return {
    id: item.id,
    nama: item.nama,
    plat_nomor: item.platNomor,
    warna: item.warna ?? "",
    kategori: item.kategori,
    tipe_default: item.tipeDefault,
    tarif_harian: item.tarifHarian,
    kondisi: item.kondisi,
    catatan: item.catatan,
    created_at: item.createdAt,
  };
}

function toSewaItem(row: RentalRow): SewaItem {
  return {
    id: row.id,
    armadaId: row.armada_id,
    namaPenyewa: row.nama_penyewa,
    instansiPenyewa: row.instansi_penyewa ?? "",
    alamatPenyewa: row.alamat_penyewa ?? "",
    noWa: row.no_wa ?? "",
    tanggalMulai: String(row.tanggal_mulai).slice(0, 10),
    jamMulai: normalizeTimeHm(row.jam_mulai, DEFAULT_JAM_BERANGKAT),
    tanggalSelesai: String(row.tanggal_selesai).slice(0, 10),
    jamSelesai: normalizeTimeHm(row.jam_selesai, DEFAULT_JAM_PULANG),
    durasiHari: Number(row.durasi_hari),
    tipeSewa: row.tipe_sewa,
    tarifHarian: Number(row.tarif_harian),
    biayaTambahan: Number(row.biaya_tambahan ?? 0),
    keteranganTambahan: row.keterangan_tambahan ?? "",
    diskonNominal: Number(row.diskon_nominal ?? 0),
    totalBiaya: Number(row.total_biaya),
    jumlahBayar: Number(row.jumlah_bayar ?? 0),
    metodeBayar: row.metode_bayar ?? "",
    status: row.status,
    tujuan: row.tujuan ?? "",
    catatan: row.catatan ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRentalRow(item: SewaItem): RentalRow {
  return {
    id: item.id,
    armada_id: item.armadaId,
    nama_penyewa: item.namaPenyewa,
    instansi_penyewa: item.instansiPenyewa ?? "",
    alamat_penyewa: item.alamatPenyewa ?? "",
    no_wa: item.noWa,
    tanggal_mulai: item.tanggalMulai,
    jam_mulai: item.jamMulai,
    tanggal_selesai: item.tanggalSelesai,
    jam_selesai: item.jamSelesai,
    durasi_hari: item.durasiHari,
    tipe_sewa: item.tipeSewa,
    tarif_harian: item.tarifHarian,
    biaya_tambahan: item.biayaTambahan,
    keterangan_tambahan: item.keteranganTambahan ?? "",
    diskon_nominal: item.diskonNominal,
    total_biaya: item.totalBiaya,
    jumlah_bayar: item.jumlahBayar,
    metode_bayar: item.metodeBayar ?? "",
    status: item.status,
    tujuan: item.tujuan,
    catatan: item.catatan,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  };
}

function toKontrakItem(row: ContractRow): KontrakItem {
  return {
    id: row.id,
    armadaId: row.armada_id,
    namaPihak: row.nama_pihak,
    alamatPihak: row.alamat_pihak ?? "",
    picNama: row.pic_nama ?? "",
    noWa: row.no_wa ?? "",
    tanggalMulai: String(row.tanggal_mulai).slice(0, 10),
    tanggalSelesai: String(row.tanggal_selesai).slice(0, 10),
    durasiBulan: Number(row.durasi_bulan),
    tarifBulanan: Number(row.tarif_bulanan),
    totalNilai: Number(row.total_nilai),
    jumlahBayar: Number(row.jumlah_bayar ?? 0),
    metodeBayar: row.metode_bayar ?? "",
    status: row.status,
    catatan: row.catatan ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toContractRow(item: KontrakItem): ContractRow {
  return {
    id: item.id,
    armada_id: item.armadaId,
    nama_pihak: item.namaPihak,
    alamat_pihak: item.alamatPihak ?? "",
    pic_nama: item.picNama,
    no_wa: item.noWa,
    tanggal_mulai: item.tanggalMulai,
    tanggal_selesai: item.tanggalSelesai,
    durasi_bulan: item.durasiBulan,
    tarif_bulanan: item.tarifBulanan,
    total_nilai: item.totalNilai,
    jumlah_bayar: item.jumlahBayar,
    metode_bayar: item.metodeBayar ?? "",
    status: item.status,
    catatan: item.catatan,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  };
}

function toInvoiceSettings(row?: InvoiceSettingsRow | null): InvoiceSettings {
  const defaults = createDefaultInvoiceSettings();
  if (!row) return defaults;
  return {
    companyName: row.company_name || defaults.companyName,
    companyTagline: row.company_tagline ?? defaults.companyTagline,
    companyAddress: row.company_address ?? defaults.companyAddress,
    companyPhone: row.company_phone ?? defaults.companyPhone,
    companyEmail: row.company_email ?? defaults.companyEmail,
    companyNpwp: row.company_npwp ?? "",
    bankName: row.bank_name ?? "",
    bankAccountNumber: row.bank_account_number ?? "",
    bankAccountHolder: row.bank_account_holder ?? "",
    signerName: row.signer_name || defaults.signerName,
    signerTitle: row.signer_title || defaults.signerTitle,
    invoiceNotes: row.invoice_notes ?? defaults.invoiceNotes,
    paymentTerms: row.payment_terms ?? defaults.paymentTerms,
    updatedAt: row.updated_at || defaults.updatedAt,
  };
}

function toInvoiceSettingsRow(settings: InvoiceSettings): InvoiceSettingsRow {
  return {
    id: "default",
    company_name: settings.companyName,
    company_tagline: settings.companyTagline,
    company_address: settings.companyAddress,
    company_phone: settings.companyPhone,
    company_email: settings.companyEmail,
    company_npwp: settings.companyNpwp,
    bank_name: settings.bankName,
    bank_account_number: settings.bankAccountNumber,
    bank_account_holder: settings.bankAccountHolder,
    signer_name: settings.signerName,
    signer_title: settings.signerTitle,
    invoice_notes: settings.invoiceNotes,
    payment_terms: settings.paymentTerms,
    updated_at: settings.updatedAt,
  };
}

export class StorageConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageConflictError";
  }
}

function buildSupabaseAuthHeaders(secretKey: string): Record<string, string> {
  if (secretKey.startsWith("sb_")) {
    return { apikey: secretKey };
  }
  return {
    apikey: secretKey,
    Authorization: `Bearer ${secretKey}`,
  };
}

async function supabaseFetch<T>(
  config: SupabaseConfig,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(`${config.url}/rest/v1/${path}`, {
      ...init,
      cache: "no-store",
      signal: controller.signal,
      headers: {
        ...buildSupabaseAuthHeaders(config.secretKey),
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      if (res.status === 409) {
        throw new StorageConflictError(
          "Data berubah bersamaan dari perangkat lain. Muat ulang dan coba kembali."
        );
      }
      if (res.status === 404 || detail.includes("PGRST205")) {
        throw new Error("Tabel database belum tersedia di Supabase.");
      }
      if (res.status === 401 || res.status === 403) {
        throw new Error("Kredensial database server tidak valid.");
      }
      throw new Error(`Gagal menghubungi database (${res.status}).`);
    }
    const text = await res.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadServerRentalData(): Promise<{
  storageMode: StorageMode;
  data: RentalData;
  error?: string;
}> {
  const config = getSupabaseConfig();
  if (!config) {
    return { storageMode: "local", data: createEmptyRentalData() };
  }

  try {
    const [vehicles, rentals, contracts, settingsRows] = await Promise.all([
      supabaseFetch<VehicleRow[]>(
        config,
        "vehicles?select=*&order=created_at.asc,id.asc"
      ),
      supabaseFetch<RentalRow[]>(
        config,
        "rentals?select=*&order=tanggal_mulai.desc,id.desc"
      ),
      supabaseFetch<ContractRow[]>(
        config,
        "contracts?select=*&order=tanggal_mulai.desc,id.desc"
      ),
      supabaseFetch<InvoiceSettingsRow[]>(
        config,
        "invoice_settings?id=eq.default&select=*"
      ),
    ]);

    return {
      storageMode: "supabase",
      data: {
        version: 3,
        updatedAt: new Date().toISOString(),
        armada: (vehicles ?? []).map(toArmadaItem),
        sewa: (rentals ?? []).map(toSewaItem),
        kontrak: (contracts ?? []).map(toKontrakItem),
        invoiceSettings: toInvoiceSettings(settingsRows?.[0]),
      },
    };
  } catch (err) {
    console.error("[storage] loadServerRentalData failed:", err);
    return {
      storageMode: "supabase",
      data: createEmptyRentalData(),
      error: "Gagal memuat data dari database cloud. Silakan muat ulang.",
    };
  }
}

export async function persistArmadaToSupabase(
  item: ArmadaItem,
  isUpdate: boolean = false
): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  if (isUpdate) {
    await supabaseFetch(config, `vehicles?id=eq.${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(toVehicleRow(item)),
    });
  } else {
    // Strict INSERT without merge-duplicates prevents silent ID-collision overwrites
    await supabaseFetch(config, "vehicles", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify([toVehicleRow(item)]),
    });
  }
}

export async function persistArmadaBatchToSupabase(
  items: ArmadaItem[]
): Promise<void> {
  const config = getSupabaseConfig();
  if (!config || items.length === 0) return;
  await supabaseFetch(config, "vehicles?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify(items.map(toVehicleRow)),
  });
}

export async function deleteArmadaFromSupabase(id: string): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  await supabaseFetch(config, `vehicles?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
}

export async function persistSewaToSupabase(
  item: SewaItem,
  isUpdate: boolean = false
): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  if (isUpdate) {
    await supabaseFetch(config, `rentals?id=eq.${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(toRentalRow(item)),
    });
  } else {
    await supabaseFetch(config, "rentals", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify([toRentalRow(item)]),
    });
  }
}

export async function deleteSewaFromSupabase(id: string): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  await supabaseFetch(config, `rentals?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
}

export async function persistKontrakToSupabase(
  item: KontrakItem,
  isUpdate: boolean = false
): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  if (isUpdate) {
    await supabaseFetch(config, `contracts?id=eq.${encodeURIComponent(item.id)}`, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(toContractRow(item)),
    });
  } else {
    await supabaseFetch(config, "contracts", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify([toContractRow(item)]),
    });
  }
}

export async function deleteKontrakFromSupabase(id: string): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  await supabaseFetch(config, `contracts?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
}

export async function persistInvoiceSettingsToSupabase(
  settings: InvoiceSettings
): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  await supabaseFetch(config, "invoice_settings?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify([toInvoiceSettingsRow(settings)]),
  });
}

export async function revokeSessionInSupabase(
  jti: string,
  expSec: number
): Promise<void> {
  if (!jti) return;
  revokeSessionJti(jti, expSec);
  const config = getSupabaseConfig();
  if (!config) return;
  try {
    await supabaseFetch(config, "rpc/ops_revoke_session_jti", {
      method: "POST",
      body: JSON.stringify({
        p_jti: jti,
        p_expires_at: new Date(expSec * 1000).toISOString(),
      }),
    });
  } catch (err) {
    console.error("[storage] revokeSessionInSupabase failed:", err);
  }
}

export async function isSessionRevokedInSupabase(
  jti: string
): Promise<boolean> {
  if (!jti) return false;
  const config = getSupabaseConfig();
  if (!config) return false;
  try {
    const result = await supabaseFetch<boolean>(
      config,
      "rpc/ops_is_session_revoked",
      {
        method: "POST",
        body: JSON.stringify({ p_jti: jti }),
      }
    );
    return result === true;
  } catch {
    return false;
  }
}

/**
 * Verifies session signature, expiry, local memory revocation, AND distributed
 * Supabase revocation so logout invalidates tokens across all serverless instances.
 */
export async function verifyActiveSession(
  token: string | undefined | null
): Promise<AdminSessionPayload | null> {
  const session = verifySessionToken(token);
  if (!session) return null;
  if (session.jti && (await isSessionRevokedInSupabase(session.jti))) {
    revokeSessionJti(session.jti, session.exp);
    return null;
  }
  return session;
}

export async function writeAdminAuditLog(entry: {
  actor: string;
  action: string;
  entityType?: string;
  entityId?: string;
  ipHash?: string;
  details?: Record<string, unknown>;
}): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  try {
    await supabaseFetch(config, "admin_audit_logs", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify([
        {
          actor: entry.actor.slice(0, 80),
          action: entry.action.slice(0, 80),
          entity_type: (entry.entityType ?? "").slice(0, 40),
          entity_id: (entry.entityId ?? "").slice(0, 64),
          ip_hash: (entry.ipHash ?? "").slice(0, 64),
          details: entry.details ?? {},
        },
      ]),
    });
  } catch {
    // Audit logging tidak boleh menggagalkan alur bisnis utama
  }
}

export async function checkLoginRateLimit(
  key: string,
  recordFailure: boolean,
  maxAttempts: number = 5
): Promise<RateLimitVerdict> {
  const config = getSupabaseConfig();
  if (!config) {
    return checkMemoryLoginRateLimit(key, recordFailure, Date.now(), maxAttempts);
  }
  try {
    const rows = await supabaseFetch<
      Array<{
        allowed: boolean;
        remaining_attempts: number;
        retry_after_seconds: number;
      }>
    >(config, "rpc/ops_check_login_rate_limit", {
      method: "POST",
      body: JSON.stringify({
        p_key: key,
        p_max_attempts: maxAttempts,
        p_window_seconds: 900,
        p_lock_seconds: 900,
        p_record_failure: recordFailure,
      }),
    });
    const first = rows?.[0];
    if (!first) {
      return checkMemoryLoginRateLimit(key, recordFailure, Date.now(), maxAttempts);
    }
    return {
      allowed: Boolean(first.allowed),
      remainingAttempts: Number(first.remaining_attempts ?? 0),
      retryAfterSeconds: Number(first.retry_after_seconds ?? 0),
    };
  } catch {
    return checkMemoryLoginRateLimit(key, recordFailure, Date.now(), maxAttempts);
  }
}

export async function clearLoginRateLimit(key: string): Promise<void> {
  clearMemoryLoginRateLimit(key);
  const config = getSupabaseConfig();
  if (!config) return;
  try {
    await supabaseFetch(config, "rpc/ops_clear_login_rate_limit", {
      method: "POST",
      body: JSON.stringify({ p_key: key }),
    });
  } catch {
    // Best-effort clear
  }
}

export async function hitVisitorBucketsInSupabase(
  keys: string[],
  increment: boolean
): Promise<Record<string, number> | null> {
  const config = getSupabaseConfig();
  if (!config) return null;
  try {
    const rows = await supabaseFetch<
      Array<{ bucket_key: string; count: number }>
    >(config, "rpc/ops_hit_visitor_buckets", {
      method: "POST",
      body: JSON.stringify({
        p_keys: keys,
        p_increment: increment,
      }),
    });
    const map: Record<string, number> = {};
    for (const row of rows ?? []) {
      map[row.bucket_key] = Number(row.count ?? 0);
    }
    return map;
  } catch {
    return null;
  }
}
