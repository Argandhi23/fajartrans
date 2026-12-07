export type ArmadaCategory =
  | "City Car / Hatchback"
  | "MPV Keluarga"
  | "MPV Premium"
  | "Minibus / Rombongan";

export type ArmadaServiceMode = "Lepas Kunci" | "Dengan Supir";
export type ArmadaStatus = "Tersedia" | "Disewa" | "Perawatan";

export interface ArmadaRecord {
  kode_armada: string; // PK, e.g. ARM-01
  nama_armada: string;
  kategori: ArmadaCategory;
  layanan_default: ArmadaServiceMode;
  kapasitas_penumpang: number;
  tarif_harian: number;
  status_unit: ArmadaStatus;
  plat_nomor: string;
  sumber_data: "Aktual (Katalog Fajar Trans)" | "Simulasi Terlabel";
  catatan: string;
}

export type PelangganSegment =
  | "Individu"
  | "Keluarga"
  | "Korporat / Dinas"
  | "Rombongan Wisata";

export interface PelangganRecord {
  kode_pelanggan: string; // PK, e.g. PLG-001 (kode anonim)
  nama_inisial: string;
  segmen: PelangganSegment;
  kota_asal: string;
  no_kontak_anonim: string;
  tanggal_daftar: string; // YYYY-MM-DD
  sumber_data: "Simulasi Terlabel" | "Data Dianonimkan";
}

export interface LayananRecord {
  kode_layanan: string; // PK, e.g. LYN-01
  nama_layanan: string;
  biaya_supir_harian: number;
  deskripsi: string;
}

export type TransactionStatus =
  | "Pending"
  | "Dikonfirmasi"
  | "Berjalan"
  | "Selesai"
  | "Dibatalkan";

export type PaymentStatus = "Belum Bayar" | "DP 50%" | "Lunas";

export interface TransaksiRecord {
  kode_transaksi: string; // PK, e.g. TRX-2026-001
  tanggal_pesan: string; // YYYY-MM-DD
  tanggal_mulai: string; // YYYY-MM-DD
  tanggal_selesai: string; // YYYY-MM-DD
  durasi_hari: number; // integer 1..30
  kode_pelanggan: string; // FK -> pelanggan.kode_pelanggan
  kode_armada: string; // FK -> armada.kode_armada
  kode_layanan: string; // FK -> layanan.kode_layanan
  tarif_harian_snapshot: number; // tarif harian armada saat pemesanan
  biaya_tambahan: number; // biaya supir tambahan / antar-jemput / overtime
  diskon_persen: number; // 0..30
  subtotal: number; // (tarif_harian_snapshot * durasi_hari) + biaya_tambahan
  nominal_diskon: number; // Math.round(subtotal * (diskon_persen / 100))
  total_biaya: number; // subtotal - nominal_diskon
  status_transaksi: TransactionStatus;
  status_pembayaran: PaymentStatus;
  tujuan_wisata: string;
  sumber_data: "Simulasi Terlabel" | "Input Uji Langsung";
  catatan: string;
}

export type GisLocationCategory =
  | "Objek Utama"
  | "Hub Transportasi"
  | "Akses Tol & Logistik"
  | "Destinasi Wisata"
  | "Fasilitas Penunjang";

export interface LokasiGisRecord {
  kode_lokasi: string; // PK, e.g. GIS-01
  nama_lokasi: string;
  kategori: GisLocationCategory;
  alamat: string;
  latitude: number;
  longitude: number;
  tautan_maps: string;
  sumber_data: string;
  kegunaan_operasional: string;
}

export interface SimDatabaseMetadata {
  schemaVersion: string;
  projectTitle: string;
  objectName: string;
  generatedAt: string;
  dataNotice: string;
}

export interface SimDatabase {
  metadata: SimDatabaseMetadata;
  armada: ArmadaRecord[];
  pelanggan: PelangganRecord[];
  layanan: LayananRecord[];
  transaksi: TransaksiRecord[];
  lokasi_gis: LokasiGisRecord[];
}

export interface FormulaInput {
  tarif_harian: number;
  durasi_hari: number;
  biaya_tambahan: number;
  diskon_persen: number;
}

export interface FormulaResult {
  biaya_sewa_armada: number;
  biaya_tambahan: number;
  subtotal: number;
  diskon_persen: number;
  nominal_diskon: number;
  total_biaya: number;
  rumus_terbaca: string;
}

export type ValidationErrorCode =
  | "REQUIRED_FIELD"
  | "INVALID_FORMAT"
  | "OUT_OF_RANGE"
  | "DUPLICATE_PK"
  | "NOT_FOUND"
  | "FK_VIOLATION"
  | "FK_RESTRICT"
  | "SCHEDULE_CONFLICT"
  | "INTEGRITY_ERROR";

export interface ValidationError {
  field: string;
  code: ValidationErrorCode;
  message: string;
}

export type OperationResult<T> =
  | { ok: true; data: T; warnings?: string[] }
  | { ok: false; errors: ValidationError[] };

export interface TransaksiInput {
  kode_transaksi: string;
  tanggal_pesan: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  durasi_hari: number;
  kode_pelanggan: string;
  kode_armada: string;
  kode_layanan: string;
  tarif_harian_snapshot?: number;
  biaya_tambahan: number;
  diskon_persen: number;
  status_transaksi: TransactionStatus;
  status_pembayaran: PaymentStatus;
  tujuan_wisata: string;
  sumber_data?: "Simulasi Terlabel" | "Input Uji Langsung";
  catatan?: string;
}

export interface QueryFilterParams {
  startDate?: string;
  endDate?: string;
  status_transaksi?: TransactionStatus | "SEMUA";
  status_pembayaran?: PaymentStatus | "SEMUA";
  kategori_armada?: ArmadaCategory | "SEMUA";
  kode_layanan?: string | "SEMUA";
  searchText?: string;
}

export interface JoinedTransaksiRow extends TransaksiRecord {
  nama_pelanggan: string;
  segmen_pelanggan: PelangganSegment;
  kota_pelanggan: string;
  nama_armada: string;
  kategori_armada: ArmadaCategory;
  plat_nomor: string;
  nama_layanan: string;
}

export interface RekapKategoriRow {
  kategori: ArmadaCategory;
  jumlah_transaksi: number;
  total_hari_sewa: number;
  total_pendapatan: number;
  rata_rata_transaksi: number;
  persentase_kontribusi: number;
}

export interface RekapBulananRow {
  periode_bulan: string; // YYYY-MM
  label_bulan: string;
  jumlah_transaksi: number;
  transaksi_batal: number;
  total_hari_sewa: number;
  total_pendapatan: number;
  nominal_lunas: number;
  nominal_belum_lunas: number;
}

export interface RekapLayananRow {
  kode_layanan: string;
  nama_layanan: string;
  jumlah_transaksi: number;
  total_hari_sewa: number;
  total_pendapatan: number;
  persentase_kontribusi: number;
}

export interface UtilisasiArmadaRow {
  kode_armada: string;
  nama_armada: string;
  kategori: ArmadaCategory;
  tarif_harian: number;
  status_unit: ArmadaStatus;
  jumlah_trip: number;
  total_hari_sewa: number;
  utilisasi_persen: number;
  total_pendapatan: number;
}

export interface ManualVerificationRow {
  kode_transaksi: string;
  nama_armada: string;
  tarif_harian: number;
  durasi_hari: number;
  biaya_tambahan: number;
  diskon_persen: number;
  hitung_manual: number;
  nilai_sistem: number;
  selisih: number;
  sesuai: boolean;
  rincian_rumus: string;
}

export interface FinancialSummaryReport {
  periode_label: string;
  startDate: string;
  endDate: string;
  jumlah_hari_periode: number;
  total_transaksi_tercatat: number;
  total_transaksi_aktif_selesai: number;
  total_transaksi_dibatalkan: number;
  total_hari_sewa: number;
  total_pendapatan_terealisasi: number;
  total_pembayaran_lunas: number;
  total_piutang_dp_belum_bayar: number;
  rata_rata_nilai_transaksi: number;
  rekap_per_kategori: RekapKategoriRow[];
  rekap_per_bulan: RekapBulananRow[];
  rekap_per_layanan: RekapLayananRow[];
}

export interface ManagementRecommendation {
  id: string;
  judul: string;
  dasar_data: string;
  periode_acuan: string;
  rekomendasi_tindakan: string;
  asumsi: string;
  keterbatasan: string;
}

export interface FleetUtilizationReport {
  periode_label: string;
  jumlah_hari_periode: number;
  utilisasi_armada: UtilisasiArmadaRow[];
  armada_terlaris: UtilisasiArmadaRow | null;
  armada_utilisasi_terendah: UtilisasiArmadaRow | null;
  rekomendasi_manajemen: ManagementRecommendation[];
}

export interface BackupEnvelope {
  app: "fajartrans-sim-web";
  schemaVersion: string;
  exportedAt: string;
  recordCounts: {
    armada: number;
    pelanggan: number;
    layanan: number;
    transaksi: number;
    lokasi_gis: number;
  };
  checksum: string;
  database: SimDatabase;
}

export interface BackupRestoreSummary {
  exportedAt: string;
  schemaVersion: string;
  checksumValid: boolean;
  recordCounts: BackupEnvelope["recordCounts"];
  totalRevenue: number;
}

export interface TestScenarioResult {
  id: number;
  kode: string;
  nama: string;
  tujuan: string;
  input_uji: string;
  ekspektasi: string;
  hasil_aktual: string;
  passed: boolean;
  detail_langkah: string[];
}

export interface DataDictionaryField {
  nama_field: string;
  tipe_data: string;
  kunci: "PK" | "FK" | "-";
  wajib: boolean;
  aturan_validasi: string;
  keterangan: string;
}

export interface DataDictionaryTable {
  nama_tabel: string;
  deskripsi: string;
  primary_key: string;
  foreign_keys: string[];
  fields: DataDictionaryField[];
}
