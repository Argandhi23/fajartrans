import { formatRupiahSim, haversineDistanceKm } from "./formula";
import {
  calculatePaidAndReceivable,
  queryFilterTransaksi,
  queryRekapitulasi,
} from "./queries";
import type {
  FinancialSummaryReport,
  FleetUtilizationReport,
  ManagementRecommendation,
  SimDatabase,
} from "./types";

/**
 * Menentukan rentang periode penuh default secara sinkron dengan isi database:
 * - Untuk data dasar periode Sep–Nov 2026, menggunakan 2026-09-01 s.d. 2026-11-30 (91 hari).
 * - Jika pengguna menambah transaksi baru di luar rentang tersebut (mis. Desember 2026),
 *   ujung periode otomatis diperluas sehingga transaksi baru langsung terhitung di KPI & Laporan.
 */
export function resolveFullPeriodConfig(db: SimDatabase): {
  startDate: string;
  endDate: string;
  label: string;
} {
  let startDate = "2026-09-01";
  let endDate = "2026-11-30";

  for (const tx of db.transaksi) {
    if (tx.tanggal_mulai && tx.tanggal_mulai < startDate) {
      startDate = tx.tanggal_mulai;
    }
    if (tx.tanggal_mulai && tx.tanggal_mulai > endDate) {
      endDate = tx.tanggal_mulai;
    }
  }

  if (startDate === "2026-09-01" && endDate === "2026-11-30") {
    return {
      startDate,
      endDate,
      label: "September–November 2026 (91 Hari)",
    };
  }

  // Jika ada transaksi baru di Desember 2026, tampilkan hingga akhir Desember 2026
  if (endDate > "2026-11-30" && endDate <= "2026-12-31") {
    endDate = "2026-12-31";
    return {
      startDate,
      endDate,
      label: "September–Desember 2026 (Termasuk Transaksi Baru)",
    };
  }

  return {
    startDate,
    endDate,
    label: `${startDate} s.d. ${endDate}`,
  };
}

/**
 * REPORT 1: Laporan Ringkasan Pendapatan & Kinerja Operasional per Periode
 * (Selalu dihitung ulang secara dinamis dari tabel sumber saat data diperbarui).
 */
export function generateFinancialSummaryReport(
  db: SimDatabase,
  options?: { startDate?: string; endDate?: string; label?: string }
): FinancialSummaryReport {
  const startDate = options?.startDate ?? "2026-09-01";
  const endDate = options?.endDate ?? "2026-11-30";
  const periode_label =
    options?.label ?? `${startDate} s.d. ${endDate}`;

  const filtered = queryFilterTransaksi(db, { startDate, endDate });
  const rekap = queryRekapitulasi(db, { startDate, endDate });

  let totalLunas = 0;
  let totalPiutang = 0;
  for (const row of filtered.rows) {
    const { dibayar, sisa_tagihan } = calculatePaidAndReceivable(row);
    totalLunas += dibayar;
    totalPiutang += sisa_tagihan;
  }

  const rataRata =
    rekap.total_transaksi_valid > 0
      ? Math.round(
          rekap.total_pendapatan_terealisasi / rekap.total_transaksi_valid
        )
      : 0;

  return {
    periode_label,
    startDate,
    endDate,
    jumlah_hari_periode: rekap.jumlah_hari_periode,
    total_transaksi_tercatat: filtered.jumlah_baris,
    total_transaksi_aktif_selesai: rekap.total_transaksi_valid,
    total_transaksi_dibatalkan: rekap.total_transaksi_batal,
    total_hari_sewa: rekap.total_hari_sewa,
    total_pendapatan_terealisasi: rekap.total_pendapatan_terealisasi,
    total_pembayaran_lunas: totalLunas,
    total_piutang_dp_belum_bayar: totalPiutang,
    rata_rata_nilai_transaksi: rataRata,
    rekap_per_kategori: rekap.rekap_per_kategori,
    rekap_per_bulan: rekap.rekap_per_bulan,
    rekap_per_layanan: rekap.rekap_per_layanan,
  };
}

/**
 * Laporan Utilisasi Armada & Catatan Rekomendasi Operasional
 */
export function generateFleetUtilizationAndDecisionsReport(
  db: SimDatabase,
  options?: { startDate?: string; endDate?: string; label?: string }
): FleetUtilizationReport {
  const startDate = options?.startDate ?? "2026-09-01";
  const endDate = options?.endDate ?? "2026-11-30";
  const periode_label =
    options?.label ?? `${startDate} s.d. ${endDate}`;

  const summary = generateFinancialSummaryReport(db, {
    startDate,
    endDate,
    label: periode_label,
  });
  const rekap = queryRekapitulasi(db, { startDate, endDate });

  const armadaSortedByRevenue = rekap.utilisasi_per_armada;
  const armadaTerlaris = armadaSortedByRevenue[0] ?? null;
  const armadaTerendah =
    armadaSortedByRevenue.length > 0
      ? [...armadaSortedByRevenue].sort(
          (a, b) => a.total_hari_sewa - b.total_hari_sewa || a.total_pendapatan - b.total_pendapatan
        )[0]
      : null;

  const topCategory = summary.rekap_per_kategori[0];
  const topService = summary.rekap_per_layanan[0];
  const piutangPersen =
    summary.total_pendapatan_terealisasi > 0
      ? Math.round(
          (summary.total_piutang_dp_belum_bayar /
            summary.total_pendapatan_terealisasi) *
            1000
        ) / 10
      : 0;

  // Hitung jarak GIS aktual secara dinamis dari tabel lokasi_gis
  const originGis =
    db.lokasi_gis.find((l) => l.kategori === "Objek Utama") ?? db.lokasi_gis[0];
  const stasiunGis = db.lokasi_gis.find((l) => l.kode_lokasi === "GIS-02");
  const grapeGis = db.lokasi_gis.find((l) => l.kode_lokasi === "GIS-06");
  const distStasiun =
    originGis && stasiunGis
      ? haversineDistanceKm(
          originGis.latitude,
          originGis.longitude,
          stasiunGis.latitude,
          stasiunGis.longitude
        )
      : 4.9;
  const distGrape =
    originGis && grapeGis
      ? haversineDistanceKm(
          originGis.latitude,
          originGis.longitude,
          grapeGis.latitude,
          grapeGis.longitude
        )
      : 7.3;

  const rekomendasi_manajemen: ManagementRecommendation[] = [
    {
      id: "KEP-01",
      judul:
        "Prioritas Perawatan Preventif & Alokasi Supir pada Kategori Kontributor Pendapatan Tertinggi",
      dasar_data: topCategory
        ? `Kategori '${topCategory.kategori}' menyumbang ${formatRupiahSim(topCategory.total_pendapatan)} (${topCategory.persentase_kontribusi}% dari total pendapatan ${formatRupiahSim(summary.total_pendapatan_terealisasi)}) melalui ${topCategory.jumlah_transaksi} transaksi (${topCategory.total_hari_sewa} hari sewa). Unit tertinggi adalah ${armadaTerlaris?.nama_armada ?? "-"} (${formatRupiahSim(armadaTerlaris?.total_pendapatan ?? 0)}; utilisasi ${armadaTerlaris?.utilisasi_persen ?? 0}%).`
        : "Belum terdapat transaksi pada periode yang dipilih.",
      periode_acuan: periode_label,
      rekomendasi_tindakan:
        "Menjadwalkan servis berkala preventif unit Minibus/Rombongan (Hiace Commuter, Hiace Premio, Elf Long Giga) pada hari kerja Senin–Rabu agar seluruh unit siap penuh pada akhir pekan, serta menyiapkan minimal 2 supir cadangan untuk lonjakan Paket Wisata & Ziarah Wali.",
      asumsi:
        `Permintaan rombongan wisata dan ziarah wali terkonsentrasi pada Kamis–Minggu; tarif sewa dan komposisi ${db.armada.length} unit armada diasumsikan tetap.`,
      keterbatasan:
        `Angka pendapatan dihitung dari ${summary.total_transaksi_tercatat} transaksi pada periode terpilih dan belum memasukkan biaya operasional BBM, tol, gaji supir, serta penyusutan kendaraan.`,
    },
    {
      id: "KEP-02",
      judul:
        "Standardisasi Kebijakan DP 50% & Pengingat Pelunasan H-1",
      dasar_data: `Terdapat sisa tagihan (status DP 50% dan Belum Bayar) sebesar ${formatRupiahSim(summary.total_piutang_dp_belum_bayar)} (${piutangPersen}% dari total nilai transaksi aktif/selesai) serta ${summary.total_transaksi_dibatalkan} transaksi dibatalkan tanpa DP.`,
      periode_acuan: periode_label,
      rekomendasi_tindakan:
        "Mewajibkan transfer DP minimal 50% maksimal 24 jam setelah reservasi dikonfirmasi agar jadwal unit terkunci di sistem, serta memeriksa filter status pembayaran setiap pagi untuk mengirim pengingat pelunasan melalui WhatsApp.",
      asumsi:
        "Pelanggan bersedia mengikuti prosedur DP 50% apabila menerima rincian konfirmasi reservasi resmi berkode transaksi.",
      keterbatasan:
        "Status pembayaran mencerminkan pencatatan akhir periode dan belum terhubung ke verifikasi mutasi bank otomatis.",
    },
    {
      id: "KEP-03",
      judul:
        "Promo Hari Kerja City Car & Antar-Jemput Stasiun Madiun",
      dasar_data: `Layanan tertinggi adalah '${topService?.nama_layanan ?? "-"}' (${formatRupiahSim(topService?.total_pendapatan ?? 0)}), sementara unit dengan hari sewa terendah adalah ${armadaTerendah?.nama_armada ?? "-"} (${armadaTerendah?.total_hari_sewa ?? 0} hari sewa; utilisasi ${armadaTerendah?.utilisasi_persen ?? 0}%). Jarak Stasiun Madiun ±${distStasiun.toFixed(1).replace(".", ",")} km dan Wana Wisata Grape ±${distGrape.toFixed(1).replace(".", ",")} km dari garasi.`,
      periode_acuan: periode_label,
      rekomendasi_tindakan:
        "Menawarkan paket promo hari kerja (weekday) untuk kategori City Car (New Agya/New Ayla/Brio) berupa gratis antar-jemput unit di Stasiun Madiun atau potongan 10% untuk sewa >= 5 hari.",
      asumsi:
        "Biaya antar-jemput dalam radius <6 km lebih rendah dibandingkan tambahan margin dari peningkatan hari sewa City Car.",
      keterbatasan:
        "Jarak peta dihitung menggunakan rumus garis lurus (Haversine) sebagai estimasi awal; waktu tempuh aktual bergantung pada lalu lintas.",
    },
  ];

  return {
    periode_label,
    jumlah_hari_periode: rekap.jumlah_hari_periode,
    utilisasi_armada: armadaSortedByRevenue,
    armada_terlaris: armadaTerlaris,
    armada_utilisasi_terendah: armadaTerendah,
    rekomendasi_manajemen,
  };
}
