import {
  calculateDaysBetween,
  calculateReservationFormula,
  formatPeriodeBulan,
  isValidIsoDate,
} from "./formula";
import type {
  ArmadaCategory,
  JoinedTransaksiRow,
  ManualVerificationRow,
  QueryFilterParams,
  RekapBulananRow,
  RekapKategoriRow,
  RekapLayananRow,
  SimDatabase,
  UtilisasiArmadaRow,
} from "./types";

/**
 * QUERY 2 (Penggabungan Tabel / Multi-Table INNER JOIN):
 * Menggabungkan transaksi_reservasi ⋈ pelanggan ⋈ armada ⋈ layanan.
 */
export function queryJoinedReservasi(db: SimDatabase): JoinedTransaksiRow[] {
  const pelangganMap = new Map(
    db.pelanggan.map((p) => [p.kode_pelanggan, p])
  );
  const armadaMap = new Map(db.armada.map((a) => [a.kode_armada, a]));
  const layananMap = new Map(db.layanan.map((l) => [l.kode_layanan, l]));

  return db.transaksi
    .map((tx): JoinedTransaksiRow => {
      const plg = pelangganMap.get(tx.kode_pelanggan);
      const arm = armadaMap.get(tx.kode_armada);
      const lyn = layananMap.get(tx.kode_layanan);

      return {
        ...tx,
        nama_pelanggan: plg?.nama_inisial ?? "(Tidak ditemukan)",
        segmen_pelanggan: plg?.segmen ?? "Individu",
        kota_pelanggan: plg?.kota_asal ?? "-",
        nama_armada: arm?.nama_armada ?? "(Tidak ditemukan)",
        kategori_armada: arm?.kategori ?? "MPV Keluarga",
        plat_nomor: arm?.plat_nomor ?? "-",
        nama_layanan: lyn?.nama_layanan ?? "(Tidak ditemukan)",
      };
    })
    .sort((a, b) => {
      if (a.tanggal_mulai !== b.tanggal_mulai) {
        return b.tanggal_mulai.localeCompare(a.tanggal_mulai);
      }
      return b.kode_transaksi.localeCompare(a.kode_transaksi);
    });
}

export interface FilteredQueryResult {
  rows: JoinedTransaksiRow[];
  jumlah_baris: number;
  jumlah_aktif_selesai: number;
  jumlah_dibatalkan: number;
  total_nilai_terealisasi: number;
  total_sisa_tagihan: number;
}

export function calculatePaidAndReceivable(row: {
  status_transaksi: string;
  status_pembayaran: string;
  total_biaya: number;
}): { dibayar: number; sisa_tagihan: number } {
  if (row.status_transaksi === "Dibatalkan") {
    return { dibayar: 0, sisa_tagihan: 0 };
  }
  if (row.status_pembayaran === "Lunas") {
    return { dibayar: row.total_biaya, sisa_tagihan: 0 };
  }
  if (row.status_pembayaran === "DP 50%") {
    const dp = Math.round(row.total_biaya * 0.5);
    return { dibayar: dp, sisa_tagihan: row.total_biaya - dp };
  }
  return { dibayar: 0, sisa_tagihan: row.total_biaya };
}

/**
 * QUERY 1 (Penyaringan / Filter Query):
 * Menyaring transaksi berdasarkan periode tanggal_mulai, status transaksi,
 * status pembayaran, kategori armada, kode layanan, dan kata kunci.
 */
export function queryFilterTransaksi(
  db: SimDatabase,
  params: QueryFilterParams
): FilteredQueryResult {
  const joined = queryJoinedReservasi(db);
  const keyword = (params.searchText ?? "").trim().toLowerCase();

  const rows = joined.filter((row) => {
    if (
      params.startDate &&
      isValidIsoDate(params.startDate) &&
      row.tanggal_mulai < params.startDate
    ) {
      return false;
    }
    if (
      params.endDate &&
      isValidIsoDate(params.endDate) &&
      row.tanggal_mulai > params.endDate
    ) {
      return false;
    }
    if (
      params.status_transaksi &&
      params.status_transaksi !== "SEMUA" &&
      row.status_transaksi !== params.status_transaksi
    ) {
      return false;
    }
    if (
      params.status_pembayaran &&
      params.status_pembayaran !== "SEMUA" &&
      row.status_pembayaran !== params.status_pembayaran
    ) {
      return false;
    }
    if (
      params.kategori_armada &&
      params.kategori_armada !== "SEMUA" &&
      row.kategori_armada !== params.kategori_armada
    ) {
      return false;
    }
    if (
      params.kode_layanan &&
      params.kode_layanan !== "SEMUA" &&
      row.kode_layanan !== params.kode_layanan
    ) {
      return false;
    }
    if (keyword) {
      const haystack = [
        row.kode_transaksi,
        row.kode_pelanggan,
        row.nama_pelanggan,
        row.kode_armada,
        row.nama_armada,
        row.nama_layanan,
        row.tujuan_wisata,
        row.kota_pelanggan,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(keyword)) return false;
    }
    return true;
  });

  let jumlah_aktif_selesai = 0;
  let jumlah_dibatalkan = 0;
  let total_nilai_terealisasi = 0;
  let total_sisa_tagihan = 0;

  for (const row of rows) {
    if (row.status_transaksi === "Dibatalkan") {
      jumlah_dibatalkan += 1;
      continue;
    }
    jumlah_aktif_selesai += 1;
    total_nilai_terealisasi += row.total_biaya;
    total_sisa_tagihan += calculatePaidAndReceivable(row).sisa_tagihan;
  }

  return {
    rows,
    jumlah_baris: rows.length,
    jumlah_aktif_selesai,
    jumlah_dibatalkan,
    total_nilai_terealisasi,
    total_sisa_tagihan,
  };
}

export interface RekapitulasiQueryResult {
  rekap_per_kategori: RekapKategoriRow[];
  rekap_per_bulan: RekapBulananRow[];
  rekap_per_layanan: RekapLayananRow[];
  utilisasi_per_armada: UtilisasiArmadaRow[];
  total_pendapatan_terealisasi: number;
  total_hari_sewa: number;
  total_transaksi_valid: number;
  total_transaksi_batal: number;
  jumlah_hari_periode: number;
}

const ORDERED_CATEGORIES: ArmadaCategory[] = [
  "Minibus / Rombongan",
  "MPV Keluarga",
  "MPV Premium",
  "City Car / Hatchback",
];

/**
 * QUERY 3 (Rekapitulasi / GROUP BY & Agregasi):
 * Mengelompokkan pendapatan, jumlah transaksi, durasi, dan utilisasi
 * berdasarkan kategori armada, bulan, layanan, dan masing-masing unit armada.
 */
export function queryRekapitulasi(
  db: SimDatabase,
  period?: { startDate?: string; endDate?: string }
): RekapitulasiQueryResult {
  const filtered = queryFilterTransaksi(db, {
    startDate: period?.startDate,
    endDate: period?.endDate,
  });

  const allRows = filtered.rows;
  const validRows = allRows.filter((r) => r.status_transaksi !== "Dibatalkan");
  const totalPendapatan = validRows.reduce((s, r) => s + r.total_biaya, 0);
  const totalHariSewa = validRows.reduce((s, r) => s + r.durasi_hari, 0);

  // Tentukan jumlah hari periode untuk rasio utilisasi armada
  let jumlahHariPeriode = 91; // Default Sep–Nov 2026 (30 + 31 + 30)
  if (
    period?.startDate &&
    period?.endDate &&
    isValidIsoDate(period.startDate) &&
    isValidIsoDate(period.endDate)
  ) {
    const span = calculateDaysBetween(period.startDate, period.endDate) + 1;
    if (span >= 1) jumlahHariPeriode = span;
  } else if (allRows.length > 0) {
    const dates = allRows.map((r) => r.tanggal_mulai).sort();
    const minD = dates[0];
    const maxD = dates[dates.length - 1];
    const span = calculateDaysBetween(minD, maxD) + 1;
    jumlahHariPeriode = Math.max(30, span);
  }

  // 1. Rekap per Kategori Armada
  const catMap = new Map<
    ArmadaCategory,
    { count: number; days: number; revenue: number }
  >();
  for (const cat of ORDERED_CATEGORIES) {
    catMap.set(cat, { count: 0, days: 0, revenue: 0 });
  }
  for (const row of validRows) {
    const cur = catMap.get(row.kategori_armada) ?? {
      count: 0,
      days: 0,
      revenue: 0,
    };
    cur.count += 1;
    cur.days += row.durasi_hari;
    cur.revenue += row.total_biaya;
    catMap.set(row.kategori_armada, cur);
  }

  const rekap_per_kategori: RekapKategoriRow[] = ORDERED_CATEGORIES.map(
    (kategori) => {
      const entry = catMap.get(kategori) ?? { count: 0, days: 0, revenue: 0 };
      return {
        kategori,
        jumlah_transaksi: entry.count,
        total_hari_sewa: entry.days,
        total_pendapatan: entry.revenue,
        rata_rata_transaksi:
          entry.count > 0 ? Math.round(entry.revenue / entry.count) : 0,
        persentase_kontribusi:
          totalPendapatan > 0
            ? Math.round((entry.revenue / totalPendapatan) * 1000) / 10
            : 0,
      };
    }
  ).sort((a, b) => b.total_pendapatan - a.total_pendapatan);

  // 2. Rekap per Bulan
  const monthMap = new Map<
    string,
    {
      count: number;
      batal: number;
      days: number;
      revenue: number;
      lunas: number;
      belumLunas: number;
    }
  >();
  for (const row of allRows) {
    const monthKey = row.tanggal_mulai.slice(0, 7);
    const cur = monthMap.get(monthKey) ?? {
      count: 0,
      batal: 0,
      days: 0,
      revenue: 0,
      lunas: 0,
      belumLunas: 0,
    };
    if (row.status_transaksi === "Dibatalkan") {
      cur.batal += 1;
    } else {
      cur.count += 1;
      cur.days += row.durasi_hari;
      cur.revenue += row.total_biaya;
      const { dibayar, sisa_tagihan } = calculatePaidAndReceivable(row);
      cur.lunas += dibayar;
      cur.belumLunas += sisa_tagihan;
    }
    monthMap.set(monthKey, cur);
  }

  const rekap_per_bulan: RekapBulananRow[] = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([periode_bulan, v]) => ({
      periode_bulan,
      label_bulan: formatPeriodeBulan(periode_bulan),
      jumlah_transaksi: v.count,
      transaksi_batal: v.batal,
      total_hari_sewa: v.days,
      total_pendapatan: v.revenue,
      nominal_lunas: v.lunas,
      nominal_belum_lunas: v.belumLunas,
    }));

  // 3. Rekap per Jenis Layanan
  const rekap_per_layanan: RekapLayananRow[] = db.layanan
    .map((lyn) => {
      const matched = validRows.filter((r) => r.kode_layanan === lyn.kode_layanan);
      const rev = matched.reduce((s, r) => s + r.total_biaya, 0);
      const days = matched.reduce((s, r) => s + r.durasi_hari, 0);
      return {
        kode_layanan: lyn.kode_layanan,
        nama_layanan: lyn.nama_layanan,
        jumlah_transaksi: matched.length,
        total_hari_sewa: days,
        total_pendapatan: rev,
        persentase_kontribusi:
          totalPendapatan > 0
            ? Math.round((rev / totalPendapatan) * 1000) / 10
            : 0,
      };
    })
    .sort((a, b) => b.total_pendapatan - a.total_pendapatan);

  // 4. Utilisasi per Unit Armada (LEFT JOIN armada -> transaksi valid)
  const utilisasi_per_armada: UtilisasiArmadaRow[] = db.armada
    .map((arm) => {
      const matched = validRows.filter((r) => r.kode_armada === arm.kode_armada);
      const days = matched.reduce((s, r) => s + r.durasi_hari, 0);
      const rev = matched.reduce((s, r) => s + r.total_biaya, 0);
      const utilisasi_persen =
        jumlahHariPeriode > 0
          ? Math.min(100, Math.round((days / jumlahHariPeriode) * 1000) / 10)
          : 0;
      return {
        kode_armada: arm.kode_armada,
        nama_armada: arm.nama_armada,
        kategori: arm.kategori,
        tarif_harian: arm.tarif_harian,
        status_unit: arm.status_unit,
        jumlah_trip: matched.length,
        total_hari_sewa: days,
        utilisasi_persen,
        total_pendapatan: rev,
      };
    })
    .sort((a, b) => b.total_pendapatan - a.total_pendapatan);

  return {
    rekap_per_kategori,
    rekap_per_bulan,
    rekap_per_layanan,
    utilisasi_per_armada,
    total_pendapatan_terealisasi: totalPendapatan,
    total_hari_sewa: totalHariSewa,
    total_transaksi_valid: validRows.length,
    total_transaksi_batal: filtered.jumlah_dibatalkan,
    jumlah_hari_periode: jumlahHariPeriode,
  };
}

/**
 * Verifikasi kecocokan perhitungan manual vs hasil sistem pada 5 transaksi sampel.
 */
export function verifyFiveManualTransactions(
  db: SimDatabase,
  sampleCodes: string[] = [
    "TRX-2026-001",
    "TRX-2026-002",
    "TRX-2026-003",
    "TRX-2026-004",
    "TRX-2026-005",
  ]
): ManualVerificationRow[] {
  const armadaMap = new Map(db.armada.map((a) => [a.kode_armada, a]));
  const selected = sampleCodes
    .map((code) => db.transaksi.find((t) => t.kode_transaksi === code))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  const list = selected.length >= 5 ? selected : db.transaksi.slice(0, 5);

  return list.map((tx) => {
    const manual = calculateReservationFormula({
      tarif_harian: tx.tarif_harian_snapshot,
      durasi_hari: tx.durasi_hari,
      biaya_tambahan: tx.biaya_tambahan,
      diskon_persen: tx.diskon_persen,
    });
    const selisih = tx.total_biaya - manual.total_biaya;
    return {
      kode_transaksi: tx.kode_transaksi,
      nama_armada: armadaMap.get(tx.kode_armada)?.nama_armada ?? tx.kode_armada,
      tarif_harian: tx.tarif_harian_snapshot,
      durasi_hari: tx.durasi_hari,
      biaya_tambahan: tx.biaya_tambahan,
      diskon_persen: tx.diskon_persen,
      hitung_manual: manual.total_biaya,
      nilai_sistem: tx.total_biaya,
      selisih,
      sesuai: selisih === 0,
      rincian_rumus: manual.rumus_terbaca,
    };
  });
}
