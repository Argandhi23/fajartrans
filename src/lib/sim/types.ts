export type ArmadaKategori = "City Car" | "MPV" | "Minibus";
export type TipeSewa = "Lepas Kunci" | "Dengan Supir";
export type ArmadaKondisi = "Siap" | "Servis";
export type SewaStatus = "Booking" | "Berjalan" | "Selesai" | "Batal";
export type KontrakStatus = "Aktif" | "Selesai" | "Batal";
export type PembayaranStatus = "Belum Bayar" | "DP" | "Lunas" | "Batal";
export type StorageMode = "local" | "supabase";

export interface ArmadaItem {
  id: string;
  nama: string;
  platNomor: string;
  kategori: ArmadaKategori;
  tipeDefault: TipeSewa;
  tarifHarian: number;
  kondisi: ArmadaKondisi;
  catatan: string;
  createdAt: string;
}

export interface SewaItem {
  id: string;
  armadaId: string;
  namaPenyewa: string;
  noWa: string;
  tanggalMulai: string; // YYYY-MM-DD
  jamMulai: string; // HH:MM
  tanggalSelesai: string; // YYYY-MM-DD
  jamSelesai: string; // HH:MM
  durasiHari: number;
  tipeSewa: TipeSewa;
  tarifHarian: number;
  biayaTambahan: number;
  diskonNominal: number;
  totalBiaya: number;
  jumlahBayar: number;
  status: SewaStatus;
  tujuan: string;
  catatan: string;
  createdAt: string;
  updatedAt: string;
}

export interface KontrakItem {
  id: string;
  armadaId: string;
  namaPihak: string;
  picNama: string;
  noWa: string;
  tanggalMulai: string; // YYYY-MM-DD
  tanggalSelesai: string; // YYYY-MM-DD
  durasiBulan: number;
  tarifBulanan: number;
  totalNilai: number;
  jumlahBayar: number;
  status: KontrakStatus;
  catatan: string;
  createdAt: string;
  updatedAt: string;
}

export interface RentalData {
  version: 2;
  updatedAt: string;
  armada: ArmadaItem[];
  sewa: SewaItem[];
  kontrak: KontrakItem[];
}

export interface ArmadaInput {
  id?: string;
  nama: string;
  platNomor?: string;
  kategori: ArmadaKategori;
  tipeDefault: TipeSewa;
  tarifHarian: number;
  kondisi?: ArmadaKondisi;
  catatan?: string;
}

export interface SewaInput {
  id?: string;
  armadaId: string;
  namaPenyewa: string;
  noWa?: string;
  tanggalMulai: string;
  jamMulai?: string;
  tanggalSelesai: string;
  jamSelesai?: string;
  tipeSewa: TipeSewa;
  tarifHarian?: number;
  biayaTambahan?: number;
  diskonNominal?: number;
  jumlahBayar?: number;
  status?: SewaStatus;
  tujuan?: string;
  catatan?: string;
}

export interface KontrakInput {
  id?: string;
  armadaId: string;
  namaPihak: string;
  picNama?: string;
  noWa?: string;
  tanggalMulai: string;
  tanggalSelesai: string;
  durasiBulan: number;
  tarifBulanan: number;
  jumlahBayar?: number;
  status?: KontrakStatus;
  catatan?: string;
}

export interface CatalogCarTemplate {
  id: string;
  name: string;
  price: number;
  duration: string;
}

export interface CostBreakdown {
  tarifHarian: number;
  durasiHari: number;
  biayaArmada: number;
  biayaTambahan: number;
  subtotal: number;
  diskonNominal: number;
  totalBiaya: number;
}

export interface PaymentBreakdown {
  status: PembayaranStatus;
  totalBiaya: number;
  uangMasuk: number;
  sisaTagihan: number;
}

export type ValidationResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; field?: string };

export interface ArmadaLiveStatus {
  armada: ArmadaItem;
  statusTampil: "Siap" | "Dipakai" | "Kontrak" | "Servis";
  sewaAktif: SewaItem | null;
  kontrakAktif: KontrakItem | null;
  bookingTerdekat: SewaItem | null;
  jumlahTrip: number;
  totalHariSewa: number;
  totalPemasukan: number;
}

export interface DashboardSummary {
  sedangJalan: number;
  unitKontrak: number;
  armadaSiap: number;
  totalArmada: number;
  armadaServis: number;
  belumLunasNominal: number;
  belumLunasJumlah: number;
  uangMasukBulanIni: number;
  omzetBulanIni: number;
  sewaBulanIni: number;
  bulanIniKey: string;
  jadwalTerdekat: Array<SewaItem & { namaArmada: string; platNomor: string }>;
  kontrakAktifList: Array<
    KontrakItem & {
      namaArmada: string;
      platNomor: string;
      sisaTagihan: number;
      sisaHari: number;
    }
  >;
  tagihanAktif: Array<
    SewaItem & {
      namaArmada: string;
      platNomor: string;
      sisaTagihan: number;
      statusBayar: PembayaranStatus;
    }
  >;
}

export interface MonthlyRecapRow {
  bulanKey: string; // YYYY-MM
  labelBulan: string;
  jumlahSewa: number;
  jumlahBatal: number;
  totalHari: number;
  totalTagihan: number;
  uangMasuk: number;
  sisaTagihan: number;
}

export interface ArmadaRecapRow {
  armadaId: string;
  namaArmada: string;
  platNomor: string;
  kategori: ArmadaKategori;
  jumlahTrip: number;
  totalHari: number;
  jumlahKontrak: number;
  totalTagihan: number;
  uangMasuk: number;
}

export interface RecapReport {
  bulanDipilih: string; // "ALL" | "YYYY-MM"
  labelPeriode: string;
  totalSewa: number;
  totalBatal: number;
  totalHari: number;
  totalTagihan: number;
  uangMasuk: number;
  sisaTagihan: number;
  kontrakAktifCount: number;
  kontrakTotalNilai: number;
  kontrakUangMasuk: number;
  kontrakSisaTagihan: number;
  gabunganUangMasuk: number;
  gabunganSisaTagihan: number;
  perBulan: MonthlyRecapRow[];
  perArmada: ArmadaRecapRow[];
  daftarBulan: Array<{ key: string; label: string }>;
}

export interface KnownCustomer {
  namaPenyewa: string;
  noWa: string;
  jumlahSewa: number;
  terakhirSewa: string;
}

export interface BackupFileEnvelope {
  app: "fajartrans-ops";
  version: 2;
  exportedAt: string;
  checksum: string;
  data: RentalData;
}
