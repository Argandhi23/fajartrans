import { normalizeVehicleColor } from "../vehicle-photo";
import type {
  ArmadaInput,
  ArmadaItem,
  ArmadaKategori,
  ArmadaKondisi,
  ArmadaLiveStatus,
  ArmadaRecapRow,
  BackupFileEnvelope,
  CatalogCarTemplate,
  CostBreakdown,
  DashboardSummary,
  InvoiceDocumentModel,
  InvoiceLineItem,
  InvoiceSettings,
  InvoiceSettingsInput,
  KnownCustomer,
  KontrakInput,
  KontrakItem,
  KontrakStatus,
  MonthlyRecapRow,
  PaymentBreakdown,
  RecapReport,
  RentalData,
  SewaInput,
  SewaItem,
  SewaStatus,
  TipeSewa,
  ValidationResult,
} from "./types";

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_HM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const ENTITY_ID_RE = /^[A-Z0-9_-]{2,32}$/;
const MAX_TARIF_HARIAN = 100_000_000;
const MAX_BIAYA_TAMBAHAN = 1_000_000_000;
const MAX_TARIF_BULANAN = 1_000_000_000;

const CONTROL_CHARS_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_CHARS_RE, "").trim().slice(0, maxLen);
}

function isValidIsoTimestamp(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

const VALID_KATEGORI: ArmadaKategori[] = ["City Car", "MPV", "Minibus"];
const VALID_TIPE_SEWA: TipeSewa[] = ["Lepas Kunci", "Dengan Supir"];
const VALID_KONDISI: ArmadaKondisi[] = ["Siap", "Servis"];
const VALID_STATUS: SewaStatus[] = ["Booking", "Berjalan", "Selesai", "Batal"];
const VALID_KONTRAK_STATUS: KontrakStatus[] = ["Aktif", "Selesai", "Batal"];

export const DEFAULT_JAM_BERANGKAT = "08:00";
export const DEFAULT_JAM_PULANG = "08:00";

const BULAN_NAMA: Record<string, string> = {
  "01": "Januari",
  "02": "Februari",
  "03": "Maret",
  "04": "April",
  "05": "Mei",
  "06": "Juni",
  "07": "Juli",
  "08": "Agustus",
  "09": "September",
  "10": "Oktober",
  "11": "November",
  "12": "Desember",
};

const BULAN_SINGKAT: Record<string, string> = {
  "01": "Jan",
  "02": "Feb",
  "03": "Mar",
  "04": "Apr",
  "05": "Mei",
  "06": "Jun",
  "07": "Jul",
  "08": "Agu",
  "09": "Sep",
  "10": "Okt",
  "11": "Nov",
  "12": "Des",
};

export function createDefaultInvoiceSettings(nowIso?: string): InvoiceSettings {
  return {
    companyName: "Fajar Trans Madiun",
    companyTagline: "Rental Mobil, Paket Wisata & Transportasi Korporat",
    companyAddress:
      "Jl. Cemp. Sari, Nongkobener, Tempursari, Kec. Wungu, Kabupaten Madiun, Jawa Timur 63181",
    companyPhone: "0897-7312-135",
    companyEmail: "Fajartric@gmail.com",
    companyNpwp: "",
    bankName: "",
    bankAccountNumber: "",
    bankAccountHolder: "",
    signerName: "Fajar Trans Madiun",
    signerTitle: "Owner / Pimpinan",
    invoiceNotes:
      "Terima kasih telah mempercayakan perjalanan Anda kepada Fajar Trans Madiun.",
    paymentTerms:
      "Pembayaran dapat dilakukan melalui transfer ke rekening resmi di atas atau tunai saat serah terima unit.",
    updatedAt: nowIso ?? new Date().toISOString(),
  };
}

export function createEmptyRentalData(nowIso?: string): RentalData {
  const ts = nowIso ?? new Date().toISOString();
  return {
    version: 3,
    updatedAt: ts,
    armada: [],
    sewa: [],
    kontrak: [],
    invoiceSettings: createDefaultInvoiceSettings(ts),
  };
}

export function cloneRentalData(data: RentalData): RentalData {
  return {
    version: 3,
    updatedAt: data.updatedAt,
    armada: data.armada.map((a) => ({ ...a })),
    sewa: data.sewa.map((s) => ({ ...s })),
    kontrak: (data.kontrak ?? []).map((k) => ({ ...k })),
    invoiceSettings: {
      ...(data.invoiceSettings ?? createDefaultInvoiceSettings(data.updatedAt)),
    },
  };
}

export function getTodayWib(now: Date = new Date()): string {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(now);
  const y =
    parts.find((p) => p.type === "year")?.value ?? String(now.getUTCFullYear());
  const m =
    parts.find((p) => p.type === "month")?.value ??
    String(now.getUTCMonth() + 1).padStart(2, "0");
  const d =
    parts.find((p) => p.type === "day")?.value ??
    String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatWibDateAndTime(isoTimestamp?: string): {
  tanggal: string;
  jam: string;
  full: string;
} {
  const dt =
    isoTimestamp && !Number.isNaN(Date.parse(isoTimestamp))
      ? new Date(isoTimestamp)
      : new Date();

  const dateIso = getTodayWib(dt);
  const tanggal = formatTanggalId(dateIso);

  const timeFormatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const hm = timeFormatter.format(dt).replace(".", ":");
  const jam = `${hm} WIB`;

  return {
    tanggal,
    jam,
    full: `${tanggal}, ${jam}`,
  };
}

export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidTimeHm(value: string): boolean {
  return TIME_HM_RE.test(value);
}

export function normalizeTimeHm(
  value: string | undefined,
  fallback: string = DEFAULT_JAM_BERANGKAT
): string {
  const trimmed = (value ?? "").trim().slice(0, 5);
  return isValidTimeHm(trimmed) ? trimmed : fallback;
}

export function parseIsoDateUtc(value: string): number {
  if (!isValidIsoDate(value)) return Number.NaN;
  const [y, m, d] = value.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function calculateDaysBetween(startIso: string, endIso: string): number {
  const s = parseIsoDateUtc(startIso);
  const e = parseIsoDateUtc(endIso);
  if (Number.isNaN(s) || Number.isNaN(e)) return Number.NaN;
  return Math.round((e - s) / 86_400_000);
}

export function addDaysToIsoDate(startIso: string, days: number): string {
  const base = parseIsoDateUtc(startIso);
  if (Number.isNaN(base) || !Number.isFinite(days)) return startIso;
  const next = new Date(base + Math.round(days) * 86_400_000);
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, "0");
  const d = String(next.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addMonthsToIsoDate(startIso: string, months: number): string {
  if (!isValidIsoDate(startIso) || !Number.isFinite(months)) return startIso;
  const [y, m, d] = startIso.split("-").map(Number);
  const targetMonthIndex = m - 1 + Math.round(months);
  const targetYear = y + Math.floor(targetMonthIndex / 12);
  const normMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, normMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(d, lastDay);
  return `${targetYear}-${String(normMonth + 1).padStart(2, "0")}-${String(clampedDay).padStart(2, "0")}`;
}

export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatTanggalId(isoDate: string): string {
  if (!isValidIsoDate(isoDate)) return isoDate || "-";
  const [y, m, d] = isoDate.split("-");
  return `${parseInt(d, 10)} ${BULAN_SINGKAT[m] ?? m} ${y}`;
}

export function formatBulanId(yyyyMm: string): string {
  const [y, m] = yyyyMm.split("-");
  if (!y || !m || !BULAN_NAMA[m]) return yyyyMm;
  return `${BULAN_NAMA[m]} ${y}`;
}

// === TERBILANG BAHASA INDONESIA (Untuk Invoice Resmi Kantor/Instansi) ===
const TERBILANG_SATUAN = [
  "",
  "Satu",
  "Dua",
  "Tiga",
  "Empat",
  "Lima",
  "Enam",
  "Tujuh",
  "Delapan",
  "Sembilan",
  "Sepuluh",
  "Sebelas",
];

function terbilangInt(n: number): string {
  if (n < 12) return TERBILANG_SATUAN[n];
  if (n < 20) return `${terbilangInt(n - 10)} Belas`;
  if (n < 100) {
    const tens = Math.floor(n / 10);
    const rem = n % 10;
    return `${TERBILANG_SATUAN[tens]} Puluh${rem > 0 ? ` ${terbilangInt(rem)}` : ""}`;
  }
  if (n < 200) {
    const rem = n - 100;
    return `Seratus${rem > 0 ? ` ${terbilangInt(rem)}` : ""}`;
  }
  if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rem = n % 100;
    return `${TERBILANG_SATUAN[hundreds]} Ratus${rem > 0 ? ` ${terbilangInt(rem)}` : ""}`;
  }
  if (n < 2000) {
    const rem = n - 1000;
    return `Seribu${rem > 0 ? ` ${terbilangInt(rem)}` : ""}`;
  }
  if (n < 1_000_000) {
    const thousands = Math.floor(n / 1000);
    const rem = n % 1000;
    return `${terbilangInt(thousands)} Ribu${rem > 0 ? ` ${terbilangInt(rem)}` : ""}`;
  }
  if (n < 1_000_000_000) {
    const millions = Math.floor(n / 1_000_000);
    const rem = n % 1_000_000;
    return `${terbilangInt(millions)} Juta${rem > 0 ? ` ${terbilangInt(rem)}` : ""}`;
  }
  if (n < 1_000_000_000_000) {
    const billions = Math.floor(n / 1_000_000_000);
    const rem = n % 1_000_000_000;
    return `${terbilangInt(billions)} Miliar${rem > 0 ? ` ${terbilangInt(rem)}` : ""}`;
  }
  return String(n);
}

export function terbilangRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  if (safe === 0) return "Nol Rupiah";
  return `${terbilangInt(safe).trim()} Rupiah`;
}

export function calculateRentalDurationDays(
  tanggalMulai: string,
  jamMulai: string,
  tanggalSelesai: string,
  jamSelesai: string
): number {
  if (
    !isValidIsoDate(tanggalMulai) ||
    !isValidIsoDate(tanggalSelesai) ||
    !isValidTimeHm(jamMulai) ||
    !isValidTimeHm(jamSelesai)
  ) {
    return Number.NaN;
  }
  const dayDiff = calculateDaysBetween(tanggalMulai, tanggalSelesai);
  if (dayDiff < 0) return Number.NaN;
  if (dayDiff === 0) {
    return jamSelesai > jamMulai ? 1 : Number.NaN;
  }
  return dayDiff;
}

export function calculateRentalCost(input: {
  tarifHarian: number;
  durasiHari: number;
  biayaTambahan?: number;
  diskonNominal?: number;
}): CostBreakdown {
  const tarifHarian = Math.max(0, Math.round(Number(input.tarifHarian) || 0));
  const durasiHari = Math.max(1, Math.round(Number(input.durasiHari) || 1));
  const biayaArmada = tarifHarian * durasiHari;
  const biayaTambahan = Math.max(
    0,
    Math.round(Number(input.biayaTambahan) || 0)
  );
  const subtotal = biayaArmada + biayaTambahan;
  const diskonNominal = Math.min(
    subtotal,
    Math.max(0, Math.round(Number(input.diskonNominal) || 0))
  );
  const totalBiaya = Math.max(0, subtotal - diskonNominal);

  return {
    tarifHarian,
    durasiHari,
    biayaArmada,
    biayaTambahan,
    subtotal,
    diskonNominal,
    totalBiaya,
  };
}

export function getPaymentBreakdown(item: {
  totalBiaya: number;
  jumlahBayar: number;
  status: string;
}): PaymentBreakdown {
  const totalBiaya = Math.max(0, Math.round(item.totalBiaya || 0));
  if (item.status === "Batal") {
    return {
      status: "Batal",
      totalBiaya,
      uangMasuk: 0,
      sisaTagihan: 0,
    };
  }
  const uangMasuk = Math.min(
    totalBiaya,
    Math.max(0, Math.round(item.jumlahBayar || 0))
  );
  const sisaTagihan = Math.max(0, totalBiaya - uangMasuk);

  if (totalBiaya === 0 || sisaTagihan === 0) {
    return { status: "Lunas", totalBiaya, uangMasuk, sisaTagihan: 0 };
  }
  if (uangMasuk > 0) {
    return { status: "DP", totalBiaya, uangMasuk, sisaTagihan };
  }
  return { status: "Belum Bayar", totalBiaya, uangMasuk: 0, sisaTagihan };
}

export function getKontrakPaymentBreakdown(kontrak: {
  totalNilai: number;
  jumlahBayar: number;
  status: KontrakStatus;
}): PaymentBreakdown {
  return getPaymentBreakdown({
    totalBiaya: kontrak.totalNilai,
    jumlahBayar: kontrak.jumlahBayar,
    status: kontrak.status,
  });
}

export function normalizeWhatsAppNumber(raw: string): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

function sanitizeFilenamePart(value: string): string {
  return (value || "Pelanggan")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 40) || "Pelanggan";
}

export function buildSewaInvoiceModel(
  sewa: SewaItem,
  armada: ArmadaItem | null | undefined,
  settings: InvoiceSettings
): InvoiceDocumentModel {
  const pay = getPaymentBreakdown(sewa);
  const jamMulai = normalizeTimeHm(sewa.jamMulai, DEFAULT_JAM_BERANGKAT);
  const jamSelesai = normalizeTimeHm(sewa.jamSelesai, DEFAULT_JAM_PULANG);
  const issued = formatWibDateAndTime(sewa.createdAt || sewa.updatedAt);
  const armadaNama = armada?.nama ?? "Armada Fajar Trans";
  const armadaPlat = armada?.platNomor ?? "";
  const biayaArmada = sewa.tarifHarian * sewa.durasiHari;

  const items: InvoiceLineItem[] = [
    {
      no: 1,
      deskripsi: `Sewa Kendaraan ${armadaNama}${armadaPlat ? ` (${armadaPlat})` : ""}`,
      subDeskripsi: `Paket ${sewa.tipeSewa} · ${formatTanggalId(sewa.tanggalMulai)} ${jamMulai} WIB s.d. ${formatTanggalId(sewa.tanggalSelesai)} ${jamSelesai} WIB${sewa.tujuan ? ` · Tujuan: ${sewa.tujuan}` : ""}`,
      qtyLabel: `${sewa.durasiHari} hari`,
      hargaSatuan: sewa.tarifHarian,
      jumlah: biayaArmada,
    },
  ];

  if (sewa.biayaTambahan > 0) {
    items.push({
      no: 2,
      deskripsi: sewa.keteranganTambahan
        ? `Biaya Tambahan — ${sewa.keteranganTambahan}`
        : "Biaya Tambahan Operasional",
      qtyLabel: "1 paket",
      hargaSatuan: sewa.biayaTambahan,
      jumlah: sewa.biayaTambahan,
    });
  }

  const subtotal = biayaArmada + sewa.biayaTambahan;
  const recipientSlug = sanitizeFilenamePart(
    sewa.instansiPenyewa || sewa.namaPenyewa
  );

  return {
    kind: "sewa",
    kodeNota: sewa.id,
    nomorInvoice: `INV/${sewa.id}`,
    tanggalTerbit: issued.tanggal,
    jamTerbit: issued.jam,
    jatuhTempo: formatTanggalId(sewa.tanggalSelesai),
    statusBayar: pay.status,
    statusTransaksi: sewa.status,
    pelangganNama: sewa.namaPenyewa,
    pelangganInstansi: sewa.instansiPenyewa ?? "",
    pelangganPic: "",
    pelangganAlamat: sewa.alamatPenyewa ?? "",
    pelangganWa: sewa.noWa,
    armadaNama,
    armadaPlat,
    paketLabel: sewa.tipeSewa,
    jadwalMulai: `${formatTanggalId(sewa.tanggalMulai)}, ${jamMulai} WIB`,
    jadwalSelesai: `${formatTanggalId(sewa.tanggalSelesai)}, ${jamSelesai} WIB`,
    durasiLabel: `${sewa.durasiHari} hari`,
    tujuan: sewa.tujuan,
    metodeBayar: sewa.metodeBayar ?? "",
    catatan: sewa.catatan,
    items,
    subtotal,
    diskonNominal: sewa.diskonNominal,
    totalTagihan: sewa.totalBiaya,
    sudahDibayar: pay.uangMasuk,
    sisaTagihan: pay.sisaTagihan,
    terbilang: terbilangRupiah(sewa.totalBiaya),
    settings,
    filename: `Invoice_${sewa.id}_${recipientSlug}.pdf`,
  };
}

export function buildKontrakInvoiceModel(
  kontrak: KontrakItem,
  armada: ArmadaItem | null | undefined,
  settings: InvoiceSettings
): InvoiceDocumentModel {
  const pay = getKontrakPaymentBreakdown(kontrak);
  const issued = formatWibDateAndTime(kontrak.createdAt || kontrak.updatedAt);
  const armadaNama = armada?.nama ?? "Armada Fajar Trans";
  const armadaPlat = armada?.platNomor ?? "";

  const items: InvoiceLineItem[] = [
    {
      no: 1,
      deskripsi: `Kontrak Sewa Unit ${armadaNama}${armadaPlat ? ` (${armadaPlat})` : ""}`,
      subDeskripsi: `Periode ${formatTanggalId(kontrak.tanggalMulai)} s.d. ${formatTanggalId(kontrak.tanggalSelesai)} (${kontrak.durasiBulan} bulan)`,
      qtyLabel: `${kontrak.durasiBulan} bulan`,
      hargaSatuan: kontrak.tarifBulanan,
      jumlah: kontrak.totalNilai,
    },
  ];

  const recipientSlug = sanitizeFilenamePart(kontrak.namaPihak);

  return {
    kind: "kontrak",
    kodeNota: kontrak.id,
    nomorInvoice: `INV/${kontrak.id}`,
    tanggalTerbit: issued.tanggal,
    jamTerbit: issued.jam,
    jatuhTempo: formatTanggalId(kontrak.tanggalSelesai),
    statusBayar: pay.status,
    statusTransaksi: kontrak.status,
    pelangganNama: kontrak.namaPihak,
    pelangganInstansi: kontrak.namaPihak,
    pelangganPic: kontrak.picNama,
    pelangganAlamat: kontrak.alamatPihak ?? "",
    pelangganWa: kontrak.noWa,
    armadaNama,
    armadaPlat,
    paketLabel: "Kontrak Bulanan / Korporat",
    jadwalMulai: formatTanggalId(kontrak.tanggalMulai),
    jadwalSelesai: formatTanggalId(kontrak.tanggalSelesai),
    durasiLabel: `${kontrak.durasiBulan} bulan`,
    tujuan: "",
    metodeBayar: kontrak.metodeBayar ?? "",
    catatan: kontrak.catatan,
    items,
    subtotal: kontrak.totalNilai,
    diskonNominal: 0,
    totalTagihan: kontrak.totalNilai,
    sudahDibayar: pay.uangMasuk,
    sisaTagihan: pay.sisaTagihan,
    terbilang: terbilangRupiah(kontrak.totalNilai),
    settings,
    filename: `Invoice_${kontrak.id}_${recipientSlug}.pdf`,
  };
}

export function buildWhatsAppReceiptText(
  sewa: SewaItem,
  armada?: ArmadaItem | null
): string {
  const pay = getPaymentBreakdown(sewa);
  const mobilNama = armada?.nama ?? "Armada Fajar Trans";
  const platText = armada?.platNomor ? ` (${armada.platNomor})` : "";
  const biayaArmada = sewa.tarifHarian * sewa.durasiHari;
  const jamMulai = normalizeTimeHm(sewa.jamMulai, DEFAULT_JAM_BERANGKAT);
  const jamSelesai = normalizeTimeHm(sewa.jamSelesai, DEFAULT_JAM_PULANG);
  const issued = formatWibDateAndTime(sewa.createdAt || sewa.updatedAt);

  const lines: string[] = [
    "*NOTA SEWA — FAJAR TRANS MADIUN*",
    `Kode: ${sewa.id}`,
    `Terbit: ${issued.full}`,
    `Penyewa: ${sewa.namaPenyewa}`,
  ];
  if (sewa.instansiPenyewa) {
    lines.push(`Instansi: ${sewa.instansiPenyewa}`);
  }
  lines.push(`Mobil: ${mobilNama}${platText}`);
  lines.push(`Paket: ${sewa.tipeSewa}`);
  lines.push(`Berangkat: ${formatTanggalId(sewa.tanggalMulai)}, ${jamMulai} WIB`);
  lines.push(
    `Pulang: ${formatTanggalId(sewa.tanggalSelesai)}, ${jamSelesai} WIB (${sewa.durasiHari} hari)`
  );

  if (sewa.tujuan) {
    lines.push(`Tujuan: ${sewa.tujuan}`);
  }

  lines.push("");
  lines.push("Rincian Biaya:");
  lines.push(
    `- Sewa ${sewa.durasiHari} hari x ${formatRupiah(sewa.tarifHarian)} = ${formatRupiah(biayaArmada)}`
  );
  if (sewa.biayaTambahan > 0) {
    const extraLabel = sewa.keteranganTambahan
      ? `Biaya tambahan (${sewa.keteranganTambahan})`
      : "Biaya tambahan";
    lines.push(`- ${extraLabel}: ${formatRupiah(sewa.biayaTambahan)}`);
  }
  if (sewa.diskonNominal > 0) {
    lines.push(`- Potongan: -${formatRupiah(sewa.diskonNominal)}`);
  }
  lines.push(`- *Total: ${formatRupiah(sewa.totalBiaya)}*`);

  if (sewa.status === "Batal") {
    lines.push("- Status: Dibatalkan");
  } else {
    lines.push(`- Sudah dibayar: ${formatRupiah(pay.uangMasuk)}`);
    lines.push(
      pay.sisaTagihan > 0
        ? `- *Sisa tagihan: ${formatRupiah(pay.sisaTagihan)} (${pay.status})*`
        : "- *Status: LUNAS*"
    );
  }

  if (sewa.catatan) {
    lines.push("");
    lines.push(`Catatan: ${sewa.catatan}`);
  }

  lines.push("");
  lines.push(
    "Terima kasih telah mempercayakan perjalanan Anda kepada Fajar Trans Madiun."
  );

  return lines.join("\n");
}

export function buildKontrakWhatsAppText(
  kontrak: KontrakItem,
  armada?: ArmadaItem | null
): string {
  const pay = getKontrakPaymentBreakdown(kontrak);
  const mobilNama = armada?.nama ?? "Armada Fajar Trans";
  const platText = armada?.platNomor ? ` (${armada.platNomor})` : "";
  const issued = formatWibDateAndTime(kontrak.createdAt || kontrak.updatedAt);

  const lines: string[] = [
    "*NOTA KONTRAK ARMADA — FAJAR TRANS MADIUN*",
    `Kode: ${kontrak.id}`,
    `Terbit: ${issued.full}`,
    `Pihak Kontrak: ${kontrak.namaPihak}`,
  ];
  if (kontrak.picNama) {
    lines.push(`PIC: ${kontrak.picNama}`);
  }
  lines.push(`Unit: ${mobilNama}${platText}`);
  lines.push(
    `Periode: ${formatTanggalId(kontrak.tanggalMulai)} s.d. ${formatTanggalId(kontrak.tanggalSelesai)} (${kontrak.durasiBulan} bulan)`
  );
  lines.push("");
  lines.push("Rincian Kontrak:");
  lines.push(
    `- ${kontrak.durasiBulan} bulan x ${formatRupiah(kontrak.tarifBulanan)} = *${formatRupiah(kontrak.totalNilai)}*`
  );
  if (kontrak.status === "Batal") {
    lines.push("- Status: Dibatalkan");
  } else {
    lines.push(`- Sudah dibayar: ${formatRupiah(pay.uangMasuk)}`);
    lines.push(
      pay.sisaTagihan > 0
        ? `- *Sisa tagihan: ${formatRupiah(pay.sisaTagihan)}*`
        : "- *Status: LUNAS*"
    );
  }
  if (kontrak.catatan) {
    lines.push("");
    lines.push(`Catatan: ${kontrak.catatan}`);
  }
  lines.push("");
  lines.push("Terima kasih atas kerja samanya bersama Fajar Trans Madiun.");
  return lines.join("\n");
}

export function buildWhatsAppUrl(noWa: string, message: string): string {
  const normalized = normalizeWhatsAppNumber(noWa);
  const encoded = encodeURIComponent(message);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function generateArmadaId(data: RentalData): string {
  const maxNum = data.armada.reduce((max, item) => {
    const match = item.id.match(/^ARM-(\d+)$/);
    return match ? Math.max(max, parseInt(match[1], 10)) : max;
  }, 0);
  return `ARM-${String(maxNum + 1).padStart(2, "0")}`;
}

export function generateSewaId(data: RentalData, tanggalMulai?: string): string {
  const refDate =
    tanggalMulai && isValidIsoDate(tanggalMulai) ? tanggalMulai : getTodayWib();
  const ym = `${refDate.slice(2, 4)}${refDate.slice(5, 7)}`;
  const pattern = new RegExp(`^SW-${ym}-(\\d+)$`);
  const maxNum = data.sewa.reduce((max, item) => {
    const match = item.id.match(pattern);
    return match ? Math.max(max, parseInt(match[1], 10)) : max;
  }, 0);
  return `SW-${ym}-${String(maxNum + 1).padStart(3, "0")}`;
}

export function generateKontrakId(
  data: RentalData,
  tanggalMulai?: string
): string {
  const refDate =
    tanggalMulai && isValidIsoDate(tanggalMulai) ? tanggalMulai : getTodayWib();
  const ym = `${refDate.slice(2, 4)}${refDate.slice(5, 7)}`;
  const pattern = new RegExp(`^KTR-${ym}-(\\d+)$`);
  const maxNum = (data.kontrak ?? []).reduce((max, item) => {
    const match = item.id.match(pattern);
    return match ? Math.max(max, parseInt(match[1], 10)) : max;
  }, 0);
  return `KTR-${ym}-${String(maxNum + 1).padStart(3, "0")}`;
}

// === INVOICE SETTINGS ===

export function saveInvoiceSettings(
  data: RentalData,
  input: InvoiceSettingsInput,
  nowIso: string = new Date().toISOString()
): ValidationResult<{ data: RentalData; settings: InvoiceSettings }> {
  const companyName = sanitizeText(input.companyName, 121);
  if (companyName.length < 2 || companyName.length > 120) {
    return {
      ok: false,
      field: "companyName",
      error: "Nama perusahaan minimal 2 karakter (maks. 120 karakter).",
    };
  }

  const defaults = createDefaultInvoiceSettings(nowIso);
  const nextSettings: InvoiceSettings = {
    companyName,
    companyTagline: sanitizeText(
      input.companyTagline ?? defaults.companyTagline,
      180
    ),
    companyAddress: sanitizeText(
      input.companyAddress ?? defaults.companyAddress,
      300
    ),
    companyPhone: sanitizeText(
      input.companyPhone ?? defaults.companyPhone,
      40
    ),
    companyEmail: sanitizeText(
      input.companyEmail ?? defaults.companyEmail,
      120
    ),
    companyNpwp: sanitizeText(input.companyNpwp ?? "", 50),
    bankName: sanitizeText(input.bankName ?? "", 80),
    bankAccountNumber: sanitizeText(input.bankAccountNumber ?? "", 60),
    bankAccountHolder: sanitizeText(input.bankAccountHolder ?? "", 120),
    signerName:
      sanitizeText(input.signerName ?? "", 120) || defaults.signerName,
    signerTitle:
      sanitizeText(input.signerTitle ?? "", 120) || defaults.signerTitle,
    invoiceNotes: sanitizeText(
      input.invoiceNotes ?? defaults.invoiceNotes,
      600
    ),
    paymentTerms: sanitizeText(
      input.paymentTerms ?? defaults.paymentTerms,
      600
    ),
    updatedAt: nowIso,
  };

  const next = cloneRentalData(data);
  next.invoiceSettings = nextSettings;
  next.updatedAt = nowIso;
  return { ok: true, data: { data: next, settings: nextSettings } };
}

// === ARMADA CRUD ===

export function saveArmada(
  data: RentalData,
  input: ArmadaInput,
  nowIso: string = new Date().toISOString()
): ValidationResult<{ data: RentalData; item: ArmadaItem }> {
  const nama = sanitizeText(input.nama, 121);
  const platNomor = sanitizeText(input.platNomor ?? "", 24).toUpperCase();
  const warna = normalizeVehicleColor(sanitizeText(input.warna ?? "", 40));
  const catatan = sanitizeText(input.catatan ?? "", 500);
  const tarifHarian = Math.round(Number(input.tarifHarian));

  if (nama.length < 2 || nama.length > 120) {
    return {
      ok: false,
      field: "nama",
      error: "Nama mobil minimal 2 karakter (maks. 120 karakter).",
    };
  }
  if (!VALID_KATEGORI.includes(input.kategori)) {
    return {
      ok: false,
      field: "kategori",
      error: "Kategori mobil tidak valid.",
    };
  }
  if (!VALID_TIPE_SEWA.includes(input.tipeDefault)) {
    return {
      ok: false,
      field: "tipeDefault",
      error: "Tipe layanan harus Lepas Kunci atau Dengan Supir.",
    };
  }
  if (!Number.isFinite(tarifHarian) || tarifHarian <= 0 || tarifHarian > 100_000_000) {
    return {
      ok: false,
      field: "tarifHarian",
      error: "Tarif harian harus lebih dari Rp 0.",
    };
  }
  const kondisi: ArmadaKondisi = input.kondisi ?? "Siap";
  if (!VALID_KONDISI.includes(kondisi)) {
    return { ok: false, field: "kondisi", error: "Kondisi unit tidak valid." };
  }

  const next = cloneRentalData(data);
  const existingIdx = input.id
    ? next.armada.findIndex((a) => a.id === input.id)
    : -1;

  if (existingIdx >= 0) {
    const existing = next.armada[existingIdx];
    const updated: ArmadaItem = {
      ...existing,
      nama,
      platNomor,
      warna,
      kategori: input.kategori,
      tipeDefault: input.tipeDefault,
      tarifHarian,
      kondisi,
      catatan,
    };
    next.armada[existingIdx] = updated;
    next.updatedAt = nowIso;
    return { ok: true, data: { data: next, item: updated } };
  }

  const newId =
    input.id && input.id.trim() && !next.armada.some((a) => a.id === input.id)
      ? input.id.trim()
      : generateArmadaId(next);

  if (!ENTITY_ID_RE.test(newId)) {
    return {
      ok: false,
      field: "id",
      error: "Format ID mobil tidak valid.",
    };
  }

  const created: ArmadaItem = {
    id: newId,
    nama,
    platNomor,
    warna,
    kategori: input.kategori,
    tipeDefault: input.tipeDefault,
    tarifHarian,
    kondisi,
    catatan,
    createdAt: nowIso,
  };
  next.armada.push(created);
  next.updatedAt = nowIso;
  return { ok: true, data: { data: next, item: created } };
}

export function toggleArmadaKondisi(
  data: RentalData,
  armadaId: string,
  kondisi: ArmadaKondisi,
  nowIso: string = new Date().toISOString()
): ValidationResult<RentalData> {
  if (!VALID_KONDISI.includes(kondisi)) {
    return { ok: false, error: "Kondisi mobil tidak valid." };
  }
  const target = data.armada.find((a) => a.id === armadaId);
  if (!target) {
    return { ok: false, error: "Mobil tidak ditemukan." };
  }
  if (kondisi === "Servis") {
    const activeRental = data.sewa.find(
      (s) => s.armadaId === armadaId && s.status === "Berjalan"
    );
    if (activeRental) {
      return {
        ok: false,
        error: `${target.nama} sedang dipakai oleh ${activeRental.namaPenyewa}. Selesaikan sewa terlebih dahulu sebelum menandai Servis.`,
      };
    }
    const activeContract = (data.kontrak ?? []).find(
      (k) => k.armadaId === armadaId && k.status === "Aktif"
    );
    if (activeContract) {
      return {
        ok: false,
        error: `${target.nama} sedang dalam kontrak aktif (${activeContract.namaPihak}). Selesaikan kontrak terlebih dahulu sebelum menandai Servis.`,
      };
    }
  }
  const next = cloneRentalData(data);
  next.armada = next.armada.map((a) =>
    a.id === armadaId ? { ...a, kondisi } : a
  );
  next.updatedAt = nowIso;
  return { ok: true, data: next };
}

export function deleteArmada(
  data: RentalData,
  armadaId: string,
  nowIso: string = new Date().toISOString()
): ValidationResult<RentalData> {
  const target = data.armada.find((a) => a.id === armadaId);
  if (!target) {
    return { ok: false, error: "Mobil tidak ditemukan." };
  }
  const sewaCount = data.sewa.filter((s) => s.armadaId === armadaId).length;
  const kontrakCount = (data.kontrak ?? []).filter(
    (k) => k.armadaId === armadaId
  ).length;
  if (sewaCount > 0 || kontrakCount > 0) {
    const parts: string[] = [];
    if (sewaCount > 0) parts.push(`${sewaCount} catatan sewa`);
    if (kontrakCount > 0) parts.push(`${kontrakCount} catatan kontrak`);
    return {
      ok: false,
      error: `${target.nama} masih dipakai di ${parts.join(" dan ")}. Hapus catatannya terlebih dahulu atau tandai unit ini sebagai Servis.`,
    };
  }
  const next = cloneRentalData(data);
  next.armada = next.armada.filter((a) => a.id !== armadaId);
  next.updatedAt = nowIso;
  return { ok: true, data: next };
}

function inferCatalogCategory(name: string, duration: string): ArmadaKategori {
  const lower = name.toLowerCase();
  if (
    lower.includes("hiace") ||
    lower.includes("elf") ||
    duration.toLowerCase().includes("driver")
  ) {
    return "Minibus";
  }
  if (
    lower.includes("brio") ||
    lower.includes("agya") ||
    lower.includes("ayla")
  ) {
    return "City Car";
  }
  return "MPV";
}

export function importCatalogArmada(
  data: RentalData,
  catalog: CatalogCarTemplate[],
  nowIso: string = new Date().toISOString()
): { data: RentalData; addedCount: number } {
  let current = cloneRentalData(data);
  let addedCount = 0;

  for (const car of catalog) {
    const isWithDriver = car.duration.toLowerCase().includes("driver");
    const variants =
      car.colors && car.colors.length > 0
        ? car.colors.map((v) => v.name)
        : [car.color ?? ""];

    for (const colorName of variants) {
      const normalizedColor = normalizeVehicleColor(colorName);
      const alreadyExists = current.armada.some(
        (a) =>
          a.nama.trim().toLowerCase() === car.name.trim().toLowerCase() &&
          (!normalizedColor ||
            normalizeVehicleColor(a.warna).toLowerCase() ===
              normalizedColor.toLowerCase())
      );
      if (alreadyExists) continue;

      const res = saveArmada(
        current,
        {
          nama: car.name,
          platNomor: "",
          warna: normalizedColor,
          kategori: inferCatalogCategory(car.name, car.duration),
          tipeDefault: isWithDriver ? "Dengan Supir" : "Lepas Kunci",
          tarifHarian: car.price,
          kondisi: "Siap",
          catatan: "",
        },
        nowIso
      );
      if (res.ok) {
        current = res.data.data;
        addedCount += 1;
      }
    }
  }

  return { data: current, addedCount };
}

// === CEK BENTROK JADWAL (SEWA & KONTRAK) ===

export function findScheduleConflict(
  sewaList: SewaItem[],
  armadaId: string,
  tanggalMulai: string,
  tanggalSelesai: string,
  excludeId?: string,
  jamMulai: string = DEFAULT_JAM_BERANGKAT,
  jamSelesai: string = DEFAULT_JAM_PULANG
): SewaItem | null {
  if (!isValidIsoDate(tanggalMulai) || !isValidIsoDate(tanggalSelesai)) {
    return null;
  }
  const normStart = `${tanggalMulai}T${normalizeTimeHm(jamMulai, DEFAULT_JAM_BERANGKAT)}`;
  const normEnd = `${tanggalSelesai}T${normalizeTimeHm(jamSelesai, DEFAULT_JAM_PULANG)}`;

  for (const item of sewaList) {
    if (excludeId && item.id === excludeId) continue;
    if (item.armadaId !== armadaId) continue;
    if (item.status === "Batal" || item.status === "Selesai") continue;
    const existStart = `${item.tanggalMulai}T${normalizeTimeHm(item.jamMulai, DEFAULT_JAM_BERANGKAT)}`;
    const existEnd = `${item.tanggalSelesai}T${normalizeTimeHm(item.jamSelesai, DEFAULT_JAM_PULANG)}`;
    if (normStart < existEnd && existStart < normEnd) {
      return item;
    }
  }
  return null;
}

export function findActiveContractConflict(
  kontrakList: KontrakItem[],
  armadaId: string,
  tanggalMulai: string,
  tanggalSelesai: string,
  excludeKontrakId?: string
): KontrakItem | null {
  if (!isValidIsoDate(tanggalMulai) || !isValidIsoDate(tanggalSelesai)) {
    return null;
  }
  for (const k of kontrakList ?? []) {
    if (excludeKontrakId && k.id === excludeKontrakId) continue;
    if (k.armadaId !== armadaId) continue;
    if (k.status !== "Aktif") continue;
    if (tanggalMulai <= k.tanggalSelesai && k.tanggalMulai <= tanggalSelesai) {
      return k;
    }
  }
  return null;
}

// === SEWA HARIAN CRUD ===

export function saveSewa(
  data: RentalData,
  input: SewaInput,
  nowIso: string = new Date().toISOString()
): ValidationResult<{ data: RentalData; item: SewaItem }> {
  const namaPenyewa = sanitizeText(input.namaPenyewa, 150);
  const instansiPenyewa = sanitizeText(input.instansiPenyewa ?? "", 180);
  const alamatPenyewa = sanitizeText(input.alamatPenyewa ?? "", 300);
  const noWa = sanitizeText(input.noWa ?? "", 32);
  const keteranganTambahan = sanitizeText(input.keteranganTambahan ?? "", 200);
  const metodeBayar = sanitizeText(input.metodeBayar ?? "", 60);
  const tujuan = sanitizeText(input.tujuan ?? "", 200);
  const catatan = sanitizeText(input.catatan ?? "", 500);
  const armada = data.armada.find((a) => a.id === input.armadaId);

  if (namaPenyewa.length < 2) {
    return {
      ok: false,
      field: "namaPenyewa",
      error: "Nama penyewa wajib diisi (minimal 2 karakter).",
    };
  }
  if (!armada) {
    return {
      ok: false,
      field: "armadaId",
      error: "Pilih mobil yang tersedia terlebih dahulu.",
    };
  }
  if (!isValidIsoDate(input.tanggalMulai)) {
    return {
      ok: false,
      field: "tanggalMulai",
      error: "Tanggal berangkat tidak valid.",
    };
  }
  if (!isValidIsoDate(input.tanggalSelesai)) {
    return {
      ok: false,
      field: "tanggalSelesai",
      error: "Tanggal pulang tidak valid.",
    };
  }

  const jamMulai =
    input.jamMulai !== undefined
      ? input.jamMulai.trim().slice(0, 5)
      : DEFAULT_JAM_BERANGKAT;
  const jamSelesai =
    input.jamSelesai !== undefined
      ? input.jamSelesai.trim().slice(0, 5)
      : DEFAULT_JAM_PULANG;

  if (!isValidTimeHm(jamMulai)) {
    return {
      ok: false,
      field: "jamMulai",
      error: "Jam berangkat tidak valid (gunakan format JJ:MM).",
    };
  }
  if (!isValidTimeHm(jamSelesai)) {
    return {
      ok: false,
      field: "jamSelesai",
      error: "Jam pulang tidak valid (gunakan format JJ:MM).",
    };
  }

  const durasiHari = calculateRentalDurationDays(
    input.tanggalMulai,
    jamMulai,
    input.tanggalSelesai,
    jamSelesai
  );
  if (!Number.isInteger(durasiHari) || durasiHari < 1) {
    return {
      ok: false,
      field: "tanggalSelesai",
      error: "Waktu pulang harus lebih akhir dari waktu berangkat.",
    };
  }
  if (durasiHari > 90) {
    return {
      ok: false,
      field: "tanggalSelesai",
      error:
        "Durasi sewa harian maksimal 90 hari. Untuk jangka panjang gunakan menu Kontrak.",
    };
  }
  if (!VALID_TIPE_SEWA.includes(input.tipeSewa)) {
    return { ok: false, field: "tipeSewa", error: "Tipe sewa tidak valid." };
  }

  const status: SewaStatus = input.status ?? "Booking";
  if (!VALID_STATUS.includes(status)) {
    return { ok: false, field: "status", error: "Status sewa tidak valid." };
  }

  const tarifHarian =
    input.tarifHarian !== undefined &&
    Number.isFinite(Number(input.tarifHarian)) &&
    Number(input.tarifHarian) > 0
      ? Math.round(Number(input.tarifHarian))
      : armada.tarifHarian;

  if (!Number.isFinite(tarifHarian) || tarifHarian <= 0 || tarifHarian > MAX_TARIF_HARIAN) {
    return {
      ok: false,
      field: "tarifHarian",
      error: "Tarif harian tidak valid (maksimal Rp 100.000.000).",
    };
  }

  const biayaTambahan = Math.round(Number(input.biayaTambahan ?? 0));
  if (
    !Number.isFinite(biayaTambahan) ||
    biayaTambahan < 0 ||
    biayaTambahan > MAX_BIAYA_TAMBAHAN
  ) {
    return {
      ok: false,
      field: "biayaTambahan",
      error: "Biaya tambahan tidak valid.",
    };
  }

  const diskonNominal = Math.round(Number(input.diskonNominal ?? 0));
  if (!Number.isFinite(diskonNominal) || diskonNominal < 0) {
    return {
      ok: false,
      field: "diskonNominal",
      error: "Potongan harga tidak boleh negatif.",
    };
  }

  const cost = calculateRentalCost({
    tarifHarian,
    durasiHari,
    biayaTambahan,
    diskonNominal,
  });

  const jumlahBayarRaw = Math.round(Number(input.jumlahBayar ?? 0));
  if (!Number.isFinite(jumlahBayarRaw) || jumlahBayarRaw < 0) {
    return {
      ok: false,
      field: "jumlahBayar",
      error: "Nominal dibayar tidak boleh negatif.",
    };
  }
  const jumlahBayar = Math.min(cost.totalBiaya, jumlahBayarRaw);

  if (status === "Booking" || status === "Berjalan") {
    const contractConflict = findActiveContractConflict(
      data.kontrak ?? [],
      armada.id,
      input.tanggalMulai,
      input.tanggalSelesai
    );
    if (contractConflict) {
      return {
        ok: false,
        field: "armadaId",
        error: `${armada.nama} sedang masuk kontrak (${contractConflict.namaPihak}) sampai ${formatTanggalId(contractConflict.tanggalSelesai)}.`,
      };
    }

    const conflict = findScheduleConflict(
      data.sewa,
      armada.id,
      input.tanggalMulai,
      input.tanggalSelesai,
      input.id,
      jamMulai,
      jamSelesai
    );
    if (conflict) {
      return {
        ok: false,
        field: "tanggalMulai",
        error: `${armada.nama} sudah dipesan oleh ${conflict.namaPenyewa} pada ${formatTanggalId(conflict.tanggalMulai)} ${conflict.jamMulai} s.d. ${formatTanggalId(conflict.tanggalSelesai)} ${conflict.jamSelesai}.`,
      };
    }
  }

  const next = cloneRentalData(data);
  const existingIdx = input.id
    ? next.sewa.findIndex((s) => s.id === input.id)
    : -1;

  if (existingIdx >= 0) {
    const existing = next.sewa[existingIdx];
    const updated: SewaItem = {
      ...existing,
      armadaId: armada.id,
      namaPenyewa,
      instansiPenyewa,
      alamatPenyewa,
      noWa,
      tanggalMulai: input.tanggalMulai,
      jamMulai,
      tanggalSelesai: input.tanggalSelesai,
      jamSelesai,
      durasiHari,
      tipeSewa: input.tipeSewa,
      tarifHarian: cost.tarifHarian,
      biayaTambahan: cost.biayaTambahan,
      keteranganTambahan,
      diskonNominal: cost.diskonNominal,
      totalBiaya: cost.totalBiaya,
      jumlahBayar,
      metodeBayar,
      status,
      tujuan,
      catatan,
      updatedAt: nowIso,
    };
    next.sewa[existingIdx] = updated;
    next.updatedAt = nowIso;
    return { ok: true, data: { data: next, item: updated } };
  }

  const newId =
    input.id && input.id.trim() && !next.sewa.some((s) => s.id === input.id)
      ? input.id.trim()
      : generateSewaId(next, input.tanggalMulai);

  if (!ENTITY_ID_RE.test(newId)) {
    return { ok: false, field: "id", error: "Format kode sewa tidak valid." };
  }

  const created: SewaItem = {
    id: newId,
    armadaId: armada.id,
    namaPenyewa,
    instansiPenyewa,
    alamatPenyewa,
    noWa,
    tanggalMulai: input.tanggalMulai,
    jamMulai,
    tanggalSelesai: input.tanggalSelesai,
    jamSelesai,
    durasiHari,
    tipeSewa: input.tipeSewa,
    tarifHarian: cost.tarifHarian,
    biayaTambahan: cost.biayaTambahan,
    keteranganTambahan,
    diskonNominal: cost.diskonNominal,
    totalBiaya: cost.totalBiaya,
    jumlahBayar,
    metodeBayar,
    status,
    tujuan,
    catatan,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  next.sewa.push(created);
  next.updatedAt = nowIso;
  return { ok: true, data: { data: next, item: created } };
}

export function updateSewaStatus(
  data: RentalData,
  sewaId: string,
  status: SewaStatus,
  nowIso: string = new Date().toISOString()
): ValidationResult<RentalData> {
  const existing = data.sewa.find((s) => s.id === sewaId);
  if (!existing) {
    return { ok: false, error: "Catatan sewa tidak ditemukan." };
  }
  const res = saveSewa(data, { ...existing, status }, nowIso);
  if (!res.ok) return res;
  return { ok: true, data: res.data.data };
}

export function recordSewaPayment(
  data: RentalData,
  sewaId: string,
  jumlahBayarBaru: number,
  nowIso: string = new Date().toISOString()
): ValidationResult<RentalData> {
  const existing = data.sewa.find((s) => s.id === sewaId);
  if (!existing) {
    return { ok: false, error: "Catatan sewa tidak ditemukan." };
  }
  if (existing.status === "Batal") {
    return {
      ok: false,
      error: "Tidak bisa mencatat pembayaran pada sewa yang dibatalkan.",
    };
  }
  const res = saveSewa(
    data,
    { ...existing, jumlahBayar: jumlahBayarBaru },
    nowIso
  );
  if (!res.ok) return res;
  return { ok: true, data: res.data.data };
}

export function deleteSewa(
  data: RentalData,
  sewaId: string,
  nowIso: string = new Date().toISOString()
): ValidationResult<RentalData> {
  if (!data.sewa.some((s) => s.id === sewaId)) {
    return { ok: false, error: "Catatan sewa tidak ditemukan." };
  }
  const next = cloneRentalData(data);
  next.sewa = next.sewa.filter((s) => s.id !== sewaId);
  next.updatedAt = nowIso;
  return { ok: true, data: next };
}

// === KONTRAK UNIT CRUD ===

export function saveKontrak(
  data: RentalData,
  input: KontrakInput,
  nowIso: string = new Date().toISOString()
): ValidationResult<{ data: RentalData; item: KontrakItem }> {
  const namaPihak = sanitizeText(input.namaPihak, 180);
  const alamatPihak = sanitizeText(input.alamatPihak ?? "", 300);
  const picNama = sanitizeText(input.picNama ?? "", 120);
  const noWa = sanitizeText(input.noWa ?? "", 32);
  const metodeBayar = sanitizeText(input.metodeBayar ?? "", 60);
  const catatan = sanitizeText(input.catatan ?? "", 500);
  const armada = data.armada.find((a) => a.id === input.armadaId);

  if (namaPihak.length < 2) {
    return {
      ok: false,
      field: "namaPihak",
      error: "Nama instansi / pihak kontrak minimal 2 karakter.",
    };
  }
  if (!armada) {
    return {
      ok: false,
      field: "armadaId",
      error: "Pilih unit mobil untuk kontrak terlebih dahulu.",
    };
  }
  if (!isValidIsoDate(input.tanggalMulai)) {
    return {
      ok: false,
      field: "tanggalMulai",
      error: "Tanggal mulai kontrak tidak valid.",
    };
  }
  if (!isValidIsoDate(input.tanggalSelesai)) {
    return {
      ok: false,
      field: "tanggalSelesai",
      error: "Tanggal selesai kontrak tidak valid.",
    };
  }
  if (input.tanggalSelesai <= input.tanggalMulai) {
    return {
      ok: false,
      field: "tanggalSelesai",
      error: "Tanggal selesai kontrak harus setelah tanggal mulai.",
    };
  }

  const durasiBulan = Math.round(Number(input.durasiBulan));
  if (!Number.isInteger(durasiBulan) || durasiBulan < 1 || durasiBulan > 60) {
    return {
      ok: false,
      field: "durasiBulan",
      error: "Durasi kontrak harus antara 1 sampai 60 bulan.",
    };
  }

  const tarifBulanan = Math.round(Number(input.tarifBulanan));
  if (
    !Number.isFinite(tarifBulanan) ||
    tarifBulanan <= 0 ||
    tarifBulanan > MAX_TARIF_BULANAN
  ) {
    return {
      ok: false,
      field: "tarifBulanan",
      error: "Tarif kontrak per bulan harus lebih dari Rp 0 (maks. Rp 1.000.000.000).",
    };
  }

  const status: KontrakStatus = input.status ?? "Aktif";
  if (!VALID_KONTRAK_STATUS.includes(status)) {
    return { ok: false, field: "status", error: "Status kontrak tidak valid." };
  }

  const totalNilai = durasiBulan * tarifBulanan;
  const jumlahBayarRaw = Math.round(Number(input.jumlahBayar ?? 0));
  if (!Number.isFinite(jumlahBayarRaw) || jumlahBayarRaw < 0) {
    return {
      ok: false,
      field: "jumlahBayar",
      error: "Nominal dibayar tidak boleh negatif.",
    };
  }
  const jumlahBayar = Math.min(totalNilai, jumlahBayarRaw);

  if (status === "Aktif") {
    const otherContract = findActiveContractConflict(
      data.kontrak ?? [],
      armada.id,
      input.tanggalMulai,
      input.tanggalSelesai,
      input.id
    );
    if (otherContract) {
      return {
        ok: false,
        field: "armadaId",
        error: `${armada.nama} sudah terikat kontrak aktif dengan ${otherContract.namaPihak} (${formatTanggalId(otherContract.tanggalMulai)} – ${formatTanggalId(otherContract.tanggalSelesai)}).`,
      };
    }

    const activeSewa = data.sewa.find(
      (s) =>
        s.armadaId === armada.id &&
        (s.status === "Booking" || s.status === "Berjalan") &&
        s.tanggalMulai <= input.tanggalSelesai &&
        input.tanggalMulai <= s.tanggalSelesai
    );
    if (activeSewa) {
      return {
        ok: false,
        field: "armadaId",
        error: `${armada.nama} masih memiliki sewa harian aktif atas nama ${activeSewa.namaPenyewa} (${formatTanggalId(activeSewa.tanggalMulai)} – ${formatTanggalId(activeSewa.tanggalSelesai)}).`,
      };
    }
  }

  const next = cloneRentalData(data);
  const existingIdx = input.id
    ? next.kontrak.findIndex((k) => k.id === input.id)
    : -1;

  if (existingIdx >= 0) {
    const existing = next.kontrak[existingIdx];
    const updated: KontrakItem = {
      ...existing,
      armadaId: armada.id,
      namaPihak,
      alamatPihak,
      picNama,
      noWa,
      tanggalMulai: input.tanggalMulai,
      tanggalSelesai: input.tanggalSelesai,
      durasiBulan,
      tarifBulanan,
      totalNilai,
      jumlahBayar,
      metodeBayar,
      status,
      catatan,
      updatedAt: nowIso,
    };
    next.kontrak[existingIdx] = updated;
    next.updatedAt = nowIso;
    return { ok: true, data: { data: next, item: updated } };
  }

  const newId =
    input.id &&
    input.id.trim() &&
    !next.kontrak.some((k) => k.id === input.id)
      ? input.id.trim()
      : generateKontrakId(next, input.tanggalMulai);

  if (!ENTITY_ID_RE.test(newId)) {
    return { ok: false, field: "id", error: "Format kode kontrak tidak valid." };
  }

  const created: KontrakItem = {
    id: newId,
    armadaId: armada.id,
    namaPihak,
    alamatPihak,
    picNama,
    noWa,
    tanggalMulai: input.tanggalMulai,
    tanggalSelesai: input.tanggalSelesai,
    durasiBulan,
    tarifBulanan,
    totalNilai,
    jumlahBayar,
    metodeBayar,
    status,
    catatan,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  next.kontrak.push(created);
  next.updatedAt = nowIso;
  return { ok: true, data: { data: next, item: created } };
}

export function updateKontrakStatus(
  data: RentalData,
  kontrakId: string,
  status: KontrakStatus,
  nowIso: string = new Date().toISOString()
): ValidationResult<RentalData> {
  const existing = (data.kontrak ?? []).find((k) => k.id === kontrakId);
  if (!existing) {
    return { ok: false, error: "Catatan kontrak tidak ditemukan." };
  }
  const res = saveKontrak(data, { ...existing, status }, nowIso);
  if (!res.ok) return res;
  return { ok: true, data: res.data.data };
}

export function recordKontrakPayment(
  data: RentalData,
  kontrakId: string,
  jumlahBayarBaru: number,
  nowIso: string = new Date().toISOString()
): ValidationResult<RentalData> {
  const existing = (data.kontrak ?? []).find((k) => k.id === kontrakId);
  if (!existing) {
    return { ok: false, error: "Catatan kontrak tidak ditemukan." };
  }
  if (existing.status === "Batal") {
    return {
      ok: false,
      error: "Tidak bisa mencatat pembayaran pada kontrak yang dibatalkan.",
    };
  }
  const res = saveKontrak(
    data,
    { ...existing, jumlahBayar: jumlahBayarBaru },
    nowIso
  );
  if (!res.ok) return res;
  return { ok: true, data: res.data.data };
}

export function deleteKontrak(
  data: RentalData,
  kontrakId: string,
  nowIso: string = new Date().toISOString()
): ValidationResult<RentalData> {
  if (!(data.kontrak ?? []).some((k) => k.id === kontrakId)) {
    return { ok: false, error: "Catatan kontrak tidak ditemukan." };
  }
  const next = cloneRentalData(data);
  next.kontrak = next.kontrak.filter((k) => k.id !== kontrakId);
  next.updatedAt = nowIso;
  return { ok: true, data: next };
}

// === STATUS ARMADA, BERANDA, & REKAP ===

export function getArmadaLiveStatuses(
  data: RentalData,
  todayIso: string = getTodayWib()
): ArmadaLiveStatus[] {
  const kontrakList = data.kontrak ?? [];
  return data.armada.map((armada) => {
    const relatedSewa = data.sewa.filter((s) => s.armadaId === armada.id);
    const validSewa = relatedSewa.filter((s) => s.status !== "Batal");
    const relatedKontrak = kontrakList.filter((k) => k.armadaId === armada.id);
    const validKontrak = relatedKontrak.filter((k) => k.status !== "Batal");

    const sewaAktif = relatedSewa.find((s) => s.status === "Berjalan") ?? null;
    const kontrakAktif =
      relatedKontrak.find((k) => k.status === "Aktif") ?? null;
    const bookingTerdekat =
      relatedSewa
        .filter((s) => s.status === "Booking" && s.tanggalSelesai >= todayIso)
        .sort((a, b) => a.tanggalMulai.localeCompare(b.tanggalMulai))[0] ?? null;

    let statusTampil: "Siap" | "Dipakai" | "Kontrak" | "Servis" = "Siap";
    if (armada.kondisi === "Servis") {
      statusTampil = "Servis";
    } else if (kontrakAktif) {
      statusTampil = "Kontrak";
    } else if (sewaAktif) {
      statusTampil = "Dipakai";
    }

    const totalHariSewa = validSewa.reduce((sum, s) => sum + s.durasiHari, 0);
    const pemasukanSewa = validSewa.reduce(
      (sum, s) => sum + getPaymentBreakdown(s).uangMasuk,
      0
    );
    const pemasukanKontrak = validKontrak.reduce(
      (sum, k) => sum + getKontrakPaymentBreakdown(k).uangMasuk,
      0
    );

    return {
      armada,
      statusTampil,
      sewaAktif,
      kontrakAktif,
      bookingTerdekat,
      jumlahTrip: validSewa.length,
      totalHariSewa,
      totalPemasukan: pemasukanSewa + pemasukanKontrak,
    };
  });
}

export function buildDashboardSummary(
  data: RentalData,
  todayIso: string = getTodayWib()
): DashboardSummary {
  const bulanIniKey = todayIso.slice(0, 7);
  const armadaMap = new Map(data.armada.map((a) => [a.id, a]));
  const liveArmada = getArmadaLiveStatuses(data, todayIso);

  const sedangJalan = data.sewa.filter((s) => s.status === "Berjalan").length;
  const unitKontrak = (data.kontrak ?? []).filter(
    (k) => k.status === "Aktif"
  ).length;
  const armadaSiap = liveArmada.filter((a) => a.statusTampil === "Siap").length;
  const armadaServis = liveArmada.filter(
    (a) => a.statusTampil === "Servis"
  ).length;

  let belumLunasNominal = 0;
  let belumLunasJumlah = 0;
  let uangMasukBulanIni = 0;
  let omzetBulanIni = 0;
  let sewaBulanIni = 0;

  const tagihanAktif: DashboardSummary["tagihanAktif"] = [];

  for (const s of data.sewa) {
    if (s.status === "Batal") continue;
    const pay = getPaymentBreakdown(s);
    const arm = armadaMap.get(s.armadaId);

    if (pay.sisaTagihan > 0) {
      belumLunasNominal += pay.sisaTagihan;
      belumLunasJumlah += 1;
      tagihanAktif.push({
        ...s,
        namaArmada: arm?.nama ?? "Armada",
        platNomor: arm?.platNomor ?? "",
        sisaTagihan: pay.sisaTagihan,
        statusBayar: pay.status,
      });
    }

    if (s.tanggalMulai.slice(0, 7) === bulanIniKey) {
      sewaBulanIni += 1;
      omzetBulanIni += s.totalBiaya;
      uangMasukBulanIni += pay.uangMasuk;
    }
  }

  tagihanAktif.sort((a, b) => a.tanggalMulai.localeCompare(b.tanggalMulai));

  const kontrakAktifList = (data.kontrak ?? [])
    .filter((k) => k.status === "Aktif")
    .map((k) => {
      const arm = armadaMap.get(k.armadaId);
      const pay = getKontrakPaymentBreakdown(k);
      const sisaHari = calculateDaysBetween(todayIso, k.tanggalSelesai);
      return {
        ...k,
        namaArmada: arm?.nama ?? "Armada",
        platNomor: arm?.platNomor ?? "",
        sisaTagihan: pay.sisaTagihan,
        sisaHari: Number.isFinite(sisaHari) ? sisaHari : 0,
      };
    })
    .sort((a, b) => a.tanggalSelesai.localeCompare(b.tanggalSelesai));

  const nextWeekIso = addDaysToIsoDate(todayIso, 7);
  const jadwalTerdekat = data.sewa
    .filter(
      (s) =>
        s.status === "Berjalan" ||
        (s.status === "Booking" &&
          s.tanggalMulai <= nextWeekIso &&
          s.tanggalSelesai >= todayIso)
    )
    .sort((a, b) => {
      if (a.status === "Berjalan" && b.status !== "Berjalan") return -1;
      if (b.status === "Berjalan" && a.status !== "Berjalan") return 1;
      if (a.tanggalMulai !== b.tanggalMulai) {
        return a.tanggalMulai.localeCompare(b.tanggalMulai);
      }
      return a.jamMulai.localeCompare(b.jamMulai);
    })
    .map((s) => {
      const arm = armadaMap.get(s.armadaId);
      return {
        ...s,
        namaArmada: arm?.nama ?? "Armada",
        platNomor: arm?.platNomor ?? "",
      };
    });

  return {
    sedangJalan,
    unitKontrak,
    armadaSiap,
    totalArmada: data.armada.length,
    armadaServis,
    belumLunasNominal,
    belumLunasJumlah,
    uangMasukBulanIni,
    omzetBulanIni,
    sewaBulanIni,
    bulanIniKey,
    jadwalTerdekat,
    kontrakAktifList,
    tagihanAktif,
  };
}

export function buildRecapReport(
  data: RentalData,
  bulanDipilih: string = "ALL"
): RecapReport {
  const kontrakList = data.kontrak ?? [];
  const monthSet = new Set<string>();
  for (const s of data.sewa) {
    if (isValidIsoDate(s.tanggalMulai)) {
      monthSet.add(s.tanggalMulai.slice(0, 7));
    }
  }
  for (const k of kontrakList) {
    if (isValidIsoDate(k.tanggalMulai)) {
      monthSet.add(k.tanggalMulai.slice(0, 7));
    }
  }
  const daftarBulan = Array.from(monthSet)
    .sort((a, b) => b.localeCompare(a))
    .map((key) => ({ key, label: formatBulanId(key) }));

  const filteredSewa =
    bulanDipilih === "ALL"
      ? data.sewa
      : data.sewa.filter((s) => s.tanggalMulai.slice(0, 7) === bulanDipilih);

  const filteredKontrak =
    bulanDipilih === "ALL"
      ? kontrakList
      : kontrakList.filter((k) => k.tanggalMulai.slice(0, 7) === bulanDipilih);

  let totalSewa = 0;
  let totalBatal = 0;
  let totalHari = 0;
  let totalTagihan = 0;
  let uangMasuk = 0;
  let sisaTagihan = 0;

  const monthMap = new Map<string, MonthlyRecapRow>();

  for (const s of filteredSewa) {
    const key = s.tanggalMulai.slice(0, 7);
    const cur = monthMap.get(key) ?? {
      bulanKey: key,
      labelBulan: formatBulanId(key),
      jumlahSewa: 0,
      jumlahBatal: 0,
      totalHari: 0,
      totalTagihan: 0,
      uangMasuk: 0,
      sisaTagihan: 0,
    };

    if (s.status === "Batal") {
      totalBatal += 1;
      cur.jumlahBatal += 1;
    } else {
      const pay = getPaymentBreakdown(s);
      totalSewa += 1;
      totalHari += s.durasiHari;
      totalTagihan += pay.totalBiaya;
      uangMasuk += pay.uangMasuk;
      sisaTagihan += pay.sisaTagihan;

      cur.jumlahSewa += 1;
      cur.totalHari += s.durasiHari;
      cur.totalTagihan += pay.totalBiaya;
      cur.uangMasuk += pay.uangMasuk;
      cur.sisaTagihan += pay.sisaTagihan;
    }
    monthMap.set(key, cur);
  }

  let kontrakAktifCount = 0;
  let kontrakTotalNilai = 0;
  let kontrakUangMasuk = 0;
  let kontrakSisaTagihan = 0;

  for (const k of filteredKontrak) {
    if (k.status === "Batal") continue;
    if (k.status === "Aktif") kontrakAktifCount += 1;
    const pay = getKontrakPaymentBreakdown(k);
    kontrakTotalNilai += pay.totalBiaya;
    kontrakUangMasuk += pay.uangMasuk;
    kontrakSisaTagihan += pay.sisaTagihan;
  }

  const perBulan = Array.from(monthMap.values()).sort((a, b) =>
    b.bulanKey.localeCompare(a.bulanKey)
  );

  const validSewa = filteredSewa.filter((s) => s.status !== "Batal");
  const validKontrak = filteredKontrak.filter((k) => k.status !== "Batal");

  const perArmada: ArmadaRecapRow[] = data.armada
    .map((arm) => {
      const sewaRows = validSewa.filter((s) => s.armadaId === arm.id);
      const kontrakRows = validKontrak.filter((k) => k.armadaId === arm.id);
      const days = sewaRows.reduce((sum, r) => sum + r.durasiHari, 0);
      const billed =
        sewaRows.reduce((sum, r) => sum + r.totalBiaya, 0) +
        kontrakRows.reduce((sum, k) => sum + k.totalNilai, 0);
      const paid =
        sewaRows.reduce(
          (sum, r) => sum + getPaymentBreakdown(r).uangMasuk,
          0
        ) +
        kontrakRows.reduce(
          (sum, k) => sum + getKontrakPaymentBreakdown(k).uangMasuk,
          0
        );
      return {
        armadaId: arm.id,
        namaArmada: arm.nama,
        platNomor: arm.platNomor,
        kategori: arm.kategori,
        jumlahTrip: sewaRows.length,
        totalHari: days,
        jumlahKontrak: kontrakRows.length,
        totalTagihan: billed,
        uangMasuk: paid,
      };
    })
    .sort(
      (a, b) =>
        b.uangMasuk - a.uangMasuk ||
        b.jumlahTrip + b.jumlahKontrak - (a.jumlahTrip + a.jumlahKontrak)
    );

  return {
    bulanDipilih,
    labelPeriode:
      bulanDipilih === "ALL" ? "Semua Waktu" : formatBulanId(bulanDipilih),
    totalSewa,
    totalBatal,
    totalHari,
    totalTagihan,
    uangMasuk,
    sisaTagihan,
    kontrakAktifCount,
    kontrakTotalNilai,
    kontrakUangMasuk,
    kontrakSisaTagihan,
    gabunganUangMasuk: uangMasuk + kontrakUangMasuk,
    gabunganSisaTagihan: sisaTagihan + kontrakSisaTagihan,
    perBulan,
    perArmada,
    daftarBulan,
  };
}

export function getKnownCustomers(sewaList: SewaItem[]): KnownCustomer[] {
  const map = new Map<string, KnownCustomer>();
  for (const s of sewaList) {
    const key = `${s.namaPenyewa.trim().toLowerCase()}|${normalizeWhatsAppNumber(s.noWa)}`;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, {
        namaPenyewa: s.namaPenyewa,
        instansiPenyewa: s.instansiPenyewa ?? "",
        alamatPenyewa: s.alamatPenyewa ?? "",
        noWa: s.noWa,
        jumlahSewa: 1,
        terakhirSewa: s.tanggalMulai,
      });
    } else {
      prev.jumlahSewa += 1;
      if (s.tanggalMulai > prev.terakhirSewa) {
        prev.terakhirSewa = s.tanggalMulai;
        if (s.noWa) prev.noWa = s.noWa;
        if (s.instansiPenyewa) prev.instansiPenyewa = s.instansiPenyewa;
        if (s.alamatPenyewa) prev.alamatPenyewa = s.alamatPenyewa;
      }
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    b.terakhirSewa.localeCompare(a.terakhirSewa)
  );
}

// === VALIDASI, BACKUP JSON (v2 & v3 compatible), & EKSPOR CSV ===

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function computeChecksum(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0").toUpperCase();
}

export function validateRentalData(value: unknown): ValidationResult<RentalData> {
  if (!isPlainObject(value)) {
    return { ok: false, error: "Format data tidak valid." };
  }
  if (!Array.isArray(value.armada) || !Array.isArray(value.sewa)) {
    return { ok: false, error: "Data harus memuat daftar armada dan sewa." };
  }
  if (value.kontrak !== undefined && !Array.isArray(value.kontrak)) {
    return { ok: false, error: "Format daftar kontrak tidak valid." };
  }

  let rebuilt = createEmptyRentalData(
    isValidIsoTimestamp(value.updatedAt) ? value.updatedAt : undefined
  );

  if (isPlainObject(value.invoiceSettings)) {
    const s = value.invoiceSettings;
    const saved = saveInvoiceSettings(
      rebuilt,
      {
        companyName: String(s.companyName ?? "Fajar Trans Madiun"),
        companyTagline:
          typeof s.companyTagline === "string" ? s.companyTagline : undefined,
        companyAddress:
          typeof s.companyAddress === "string" ? s.companyAddress : undefined,
        companyPhone:
          typeof s.companyPhone === "string" ? s.companyPhone : undefined,
        companyEmail:
          typeof s.companyEmail === "string" ? s.companyEmail : undefined,
        companyNpwp: typeof s.companyNpwp === "string" ? s.companyNpwp : "",
        bankName: typeof s.bankName === "string" ? s.bankName : "",
        bankAccountNumber:
          typeof s.bankAccountNumber === "string" ? s.bankAccountNumber : "",
        bankAccountHolder:
          typeof s.bankAccountHolder === "string" ? s.bankAccountHolder : "",
        signerName: typeof s.signerName === "string" ? s.signerName : undefined,
        signerTitle:
          typeof s.signerTitle === "string" ? s.signerTitle : undefined,
        invoiceNotes:
          typeof s.invoiceNotes === "string" ? s.invoiceNotes : undefined,
        paymentTerms:
          typeof s.paymentTerms === "string" ? s.paymentTerms : undefined,
      },
      typeof s.updatedAt === "string" ? s.updatedAt : rebuilt.updatedAt
    );
    if (saved.ok) {
      rebuilt = saved.data.data;
    }
  }

  const seenArmada = new Set<string>();
  for (let i = 0; i < value.armada.length; i += 1) {
    const row = value.armada[i];
    if (!isPlainObject(row)) {
      return { ok: false, error: `Data mobil baris ${i + 1} rusak.` };
    }
    const id = typeof row.id === "string" ? row.id.trim() : "";
    if (!id || !ENTITY_ID_RE.test(id) || seenArmada.has(id)) {
      return {
        ok: false,
        error: `ID mobil baris ${i + 1} kosong atau duplikat.`,
      };
    }
    seenArmada.add(id);

    const res = saveArmada(
      rebuilt,
      {
        id,
        nama: String(row.nama ?? ""),
        platNomor: String(row.platNomor ?? ""),
        warna: typeof row.warna === "string" ? row.warna : "",
        kategori: row.kategori as ArmadaKategori,
        tipeDefault: row.tipeDefault as TipeSewa,
        tarifHarian: Number(row.tarifHarian),
        kondisi: (row.kondisi as ArmadaKondisi) ?? "Siap",
        catatan: String(row.catatan ?? ""),
      },
      isValidIsoTimestamp(row.createdAt) ? row.createdAt : rebuilt.updatedAt
    );
    if (!res.ok) {
      return { ok: false, error: `Mobil '${id}': ${res.error}` };
    }
    rebuilt = res.data.data;
  }

  const kontrakRows = Array.isArray(value.kontrak) ? value.kontrak : [];
  const seenKontrak = new Set<string>();
  for (let i = 0; i < kontrakRows.length; i += 1) {
    const row = kontrakRows[i];
    if (!isPlainObject(row)) {
      return { ok: false, error: `Data kontrak baris ${i + 1} rusak.` };
    }
    const id = typeof row.id === "string" ? row.id.trim() : "";
    if (!id || !ENTITY_ID_RE.test(id) || seenKontrak.has(id)) {
      return {
        ok: false,
        error: `Kode kontrak baris ${i + 1} kosong atau duplikat.`,
      };
    }
    seenKontrak.add(id);

    const res = saveKontrak(
      rebuilt,
      {
        id,
        armadaId: String(row.armadaId ?? ""),
        namaPihak: String(row.namaPihak ?? ""),
        alamatPihak: String(row.alamatPihak ?? ""),
        picNama: String(row.picNama ?? ""),
        noWa: String(row.noWa ?? ""),
        tanggalMulai: String(row.tanggalMulai ?? ""),
        tanggalSelesai: String(row.tanggalSelesai ?? ""),
        durasiBulan: Number(row.durasiBulan),
        tarifBulanan: Number(row.tarifBulanan),
        jumlahBayar: Number(row.jumlahBayar ?? 0),
        metodeBayar: String(row.metodeBayar ?? ""),
        status: row.status as KontrakStatus,
        catatan: String(row.catatan ?? ""),
      },
      isValidIsoTimestamp(row.updatedAt) ? row.updatedAt : rebuilt.updatedAt
    );
    if (!res.ok) {
      return { ok: false, error: `Kontrak '${id}': ${res.error}` };
    }
    if (isValidIsoTimestamp(row.createdAt)) {
      const idx = res.data.data.kontrak.findIndex((k) => k.id === id);
      if (idx >= 0) res.data.data.kontrak[idx].createdAt = row.createdAt;
    }
    rebuilt = res.data.data;
  }

  const seenSewa = new Set<string>();
  for (let i = 0; i < value.sewa.length; i += 1) {
    const row = value.sewa[i];
    if (!isPlainObject(row)) {
      return { ok: false, error: `Data sewa baris ${i + 1} rusak.` };
    }
    const id = typeof row.id === "string" ? row.id.trim() : "";
    if (!id || !ENTITY_ID_RE.test(id) || seenSewa.has(id)) {
      return {
        ok: false,
        error: `Kode sewa baris ${i + 1} kosong atau duplikat.`,
      };
    }
    seenSewa.add(id);

    const res = saveSewa(
      rebuilt,
      {
        id,
        armadaId: String(row.armadaId ?? ""),
        namaPenyewa: String(row.namaPenyewa ?? ""),
        instansiPenyewa: String(row.instansiPenyewa ?? ""),
        alamatPenyewa: String(row.alamatPenyewa ?? ""),
        noWa: String(row.noWa ?? ""),
        tanggalMulai: String(row.tanggalMulai ?? ""),
        jamMulai:
          typeof row.jamMulai === "string"
            ? row.jamMulai
            : DEFAULT_JAM_BERANGKAT,
        tanggalSelesai: String(row.tanggalSelesai ?? ""),
        jamSelesai:
          typeof row.jamSelesai === "string"
            ? row.jamSelesai
            : DEFAULT_JAM_PULANG,
        tipeSewa: row.tipeSewa as TipeSewa,
        tarifHarian: Number(row.tarifHarian),
        biayaTambahan: Number(row.biayaTambahan ?? 0),
        keteranganTambahan: String(row.keteranganTambahan ?? ""),
        diskonNominal: Number(row.diskonNominal ?? 0),
        jumlahBayar: Number(row.jumlahBayar ?? 0),
        metodeBayar: String(row.metodeBayar ?? ""),
        status: row.status as SewaStatus,
        tujuan: String(row.tujuan ?? ""),
        catatan: String(row.catatan ?? ""),
      },
      isValidIsoTimestamp(row.updatedAt) ? row.updatedAt : rebuilt.updatedAt
    );
    if (!res.ok) {
      return { ok: false, error: `Sewa '${id}': ${res.error}` };
    }
    if (isValidIsoTimestamp(row.createdAt)) {
      const idx = res.data.data.sewa.findIndex((s) => s.id === id);
      if (idx >= 0) res.data.data.sewa[idx].createdAt = row.createdAt;
    }
    rebuilt = res.data.data;
  }

  return { ok: true, data: rebuilt };
}

export function serializeBackupJson(
  data: RentalData,
  exportedAt: string = new Date().toISOString()
): string {
  const snapshot = cloneRentalData(data);
  const envelope: BackupFileEnvelope = {
    app: "fajartrans-ops",
    version: 3,
    exportedAt,
    checksum: computeChecksum(JSON.stringify(snapshot)),
    data: snapshot,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseBackupJson(jsonText: string): ValidationResult<RentalData> {
  if (jsonText.length > 5_000_000) {
    return { ok: false, error: "Ukuran file cadangan terlalu besar (maks. 5 MB)." };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return {
      ok: false,
      error: "File cadangan bukan JSON yang valid.",
    };
  }
  if (!isPlainObject(parsed)) {
    return { ok: false, error: "Isi file cadangan tidak sesuai format." };
  }

  if (
    parsed.app === "fajartrans-ops" &&
    isPlainObject(parsed.data) &&
    typeof parsed.checksum === "string" &&
    parsed.checksum.trim().length === 8
  ) {
    const expectedChecksum = computeChecksum(JSON.stringify(parsed.data));
    if (expectedChecksum !== parsed.checksum.trim().toUpperCase()) {
      return {
        ok: false,
        error:
          "Checksum file cadangan tidak cocok (file mungkin rusak atau telah dimodifikasi).",
      };
    }
  }

  const candidate =
    parsed.app === "fajartrans-ops" && isPlainObject(parsed.data)
      ? parsed.data
      : parsed;

  return validateRentalData(candidate);
}

function escapeCsvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  // Mitigasi CSV / Excel Formula Injection (termasuk spasi/newline di depan)
  if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportSewaToCsv(
  data: RentalData,
  bulanDipilih: string = "ALL"
): string {
  const armadaMap = new Map(data.armada.map((a) => [a.id, a]));
  const headers = [
    "Jenis",
    "Kode",
    "Status",
    "Penyewa / Pihak Kontrak",
    "Instansi / Kantor",
    "No WA",
    "Mobil",
    "Warna",
    "Plat Nomor",
    "Paket",
    "Tanggal Berangkat",
    "Jam Berangkat",
    "Tanggal Pulang",
    "Jam Pulang",
    "Durasi",
    "Total (Rp)",
    "Sudah Dibayar (Rp)",
    "Sisa Tagihan (Rp)",
    "Status Bayar",
    "Metode Bayar",
    "Tujuan / PIC",
    "Catatan",
  ];

  const sortedSewa = [...data.sewa]
    .filter(
      (s) =>
        bulanDipilih === "ALL" || s.tanggalMulai.slice(0, 7) === bulanDipilih
    )
    .sort((a, b) => b.tanggalMulai.localeCompare(a.tanggalMulai));
  const sortedKontrak = [...(data.kontrak ?? [])]
    .filter(
      (k) =>
        bulanDipilih === "ALL" || k.tanggalMulai.slice(0, 7) === bulanDipilih
    )
    .sort((a, b) => b.tanggalMulai.localeCompare(a.tanggalMulai));

  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const s of sortedSewa) {
    const arm = armadaMap.get(s.armadaId);
    const pay = getPaymentBreakdown(s);
    lines.push(
      [
        "Sewa Harian",
        s.id,
        s.status,
        s.namaPenyewa,
        s.instansiPenyewa,
        s.noWa,
        arm?.nama ?? "",
        arm?.warna ?? "",
        arm?.platNomor ?? "",
        s.tipeSewa,
        s.tanggalMulai,
        s.jamMulai,
        s.tanggalSelesai,
        s.jamSelesai,
        `${s.durasiHari} hari`,
        s.totalBiaya,
        pay.uangMasuk,
        pay.sisaTagihan,
        pay.status,
        s.metodeBayar,
        s.tujuan,
        s.catatan,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  for (const k of sortedKontrak) {
    const arm = armadaMap.get(k.armadaId);
    const pay = getKontrakPaymentBreakdown(k);
    lines.push(
      [
        "Kontrak",
        k.id,
        k.status,
        k.namaPihak,
        k.namaPihak,
        k.noWa,
        arm?.nama ?? "",
        arm?.warna ?? "",
        arm?.platNomor ?? "",
        "Kontrak Bulanan",
        k.tanggalMulai,
        "-",
        k.tanggalSelesai,
        "-",
        `${k.durasiBulan} bulan`,
        k.totalNilai,
        pay.uangMasuk,
        pay.sisaTagihan,
        pay.status,
        k.metodeBayar,
        k.picNama,
        k.catatan,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  return `\uFEFF${lines.join("\r\n")}`;
}
