import type { FormulaInput, FormulaResult } from "./types";

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Memvalidasi string tanggal berformat YYYY-MM-DD secara ketat
 * (menolak tanggal tidak nyata seperti 2026-02-30).
 */
export function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Mengonversi tanggal ISO YYYY-MM-DD menjadi timestamp UTC tengah malam (ms).
 */
export function parseIsoDateUtc(value: string): number {
  if (!isValidIsoDate(value)) {
    return Number.NaN;
  }
  const [year, month, day] = value.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/**
 * Menghitung selisih hari (sewa per 24 jam) antara tanggal_mulai dan tanggal_selesai.
 * Contoh: 2026-09-05 s.d. 2026-09-07 = 2 hari.
 */
export function calculateDaysBetween(
  tanggalMulai: string,
  tanggalSelesai: string
): number {
  const start = parseIsoDateUtc(tanggalMulai);
  const end = parseIsoDateUtc(tanggalSelesai);
  if (Number.isNaN(start) || Number.isNaN(end)) {
    return Number.NaN;
  }
  return Math.round((end - start) / 86_400_000);
}

/**
 * Menambahkan sejumlah hari pada tanggal ISO YYYY-MM-DD.
 */
export function addDaysToIsoDate(isoDate: string, days: number): string {
  const base = parseIsoDateUtc(isoDate);
  if (Number.isNaN(base) || !Number.isFinite(days)) {
    return isoDate;
  }
  const next = new Date(base + Math.round(days) * 86_400_000);
  const y = next.getUTCFullYear();
  const m = String(next.getUTCMonth() + 1).padStart(2, "0");
  const d = String(next.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatRupiahSim(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(safe);
}

/**
 * Saran diskon otomatis Fajar Trans:
 * - Durasi >= 5 hari: disarankan diskon 10% (paket long-trip)
 * - Durasi 3-4 hari: disarankan 5% (opsional) atau 0%
 */
export function suggestDiscountPercent(durasiHari: number): number {
  if (!Number.isFinite(durasiHari) || durasiHari < 5) return 0;
  return 10;
}

/**
 * Formula inti Sistem Reservasi Fajar Trans Madiun:
 *   biaya_sewa_armada = tarif_harian * durasi_hari
 *   subtotal          = biaya_sewa_armada + biaya_tambahan
 *   nominal_diskon    = Math.round(subtotal * (diskon_persen / 100))
 *   total_biaya       = subtotal - nominal_diskon
 */
export function calculateReservationFormula(input: FormulaInput): FormulaResult {
  const tarif = Math.max(0, Math.round(Number(input.tarif_harian) || 0));
  const durasi = Math.max(0, Math.round(Number(input.durasi_hari) || 0));
  const tambahan = Math.max(0, Math.round(Number(input.biaya_tambahan) || 0));
  const diskonPersen = Math.min(
    100,
    Math.max(0, Number(input.diskon_persen) || 0)
  );

  const biaya_sewa_armada = tarif * durasi;
  const subtotal = biaya_sewa_armada + tambahan;
  const nominal_diskon = Math.round(subtotal * (diskonPersen / 100));
  const total_biaya = subtotal - nominal_diskon;

  const rumus_terbaca = `(${formatRupiahSim(tarif)} × ${durasi} hari) + ${formatRupiahSim(tambahan)} - ${diskonPersen}% (${formatRupiahSim(nominal_diskon)}) = ${formatRupiahSim(total_biaya)}`;

  return {
    biaya_sewa_armada,
    biaya_tambahan: tambahan,
    subtotal,
    diskon_persen: diskonPersen,
    nominal_diskon,
    total_biaya,
    rumus_terbaca,
  };
}

/**
 * Menghitung jarak garis lurus (Haversine, dalam km) antara dua titik koordinat WGS-84.
 */
export function haversineDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

const BULAN_ID: Record<string, string> = {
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

export function formatPeriodeBulan(yyyyMm: string): string {
  const [year, month] = yyyyMm.split("-");
  if (!year || !month || !BULAN_ID[month]) return yyyyMm;
  return `${BULAN_ID[month]} ${year}`;
}
