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
  KnownCustomer,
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

const VALID_KATEGORI: ArmadaKategori[] = ["City Car", "MPV", "Minibus"];
const VALID_TIPE_SEWA: TipeSewa[] = ["Lepas Kunci", "Dengan Supir"];
const VALID_KONDISI: ArmadaKondisi[] = ["Siap", "Servis"];
const VALID_STATUS: SewaStatus[] = ["Booking", "Berjalan", "Selesai", "Batal"];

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

export function createEmptyRentalData(nowIso?: string): RentalData {
  return {
    version: 2,
    updatedAt: nowIso ?? new Date().toISOString(),
    armada: [],
    sewa: [],
  };
}

export function cloneRentalData(data: RentalData): RentalData {
  return {
    version: 2,
    updatedAt: data.updatedAt,
    armada: data.armada.map((a) => ({ ...a })),
    sewa: data.sewa.map((s) => ({ ...s })),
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
  const y = parts.find((p) => p.type === "year")?.value ?? String(now.getUTCFullYear());
  const m =
    parts.find((p) => p.type === "month")?.value ??
    String(now.getUTCMonth() + 1).padStart(2, "0");
  const d =
    parts.find((p) => p.type === "day")?.value ??
    String(now.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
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

export function calculateRentalCost(input: {
  tarifHarian: number;
  durasiHari: number;
  biayaTambahan?: number;
  diskonNominal?: number;
}): CostBreakdown {
  const tarifHarian = Math.max(0, Math.round(Number(input.tarifHarian) || 0));
  const durasiHari = Math.max(1, Math.round(Number(input.durasiHari) || 1));
  const biayaArmada = tarifHarian * durasiHari;
  const biayaTambahan = Math.max(0, Math.round(Number(input.biayaTambahan) || 0));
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

export function getPaymentBreakdown(sewa: {
  totalBiaya: number;
  jumlahBayar: number;
  status: SewaStatus;
}): PaymentBreakdown {
  const totalBiaya = Math.max(0, Math.round(sewa.totalBiaya || 0));
  if (sewa.status === "Batal") {
    return {
      status: "Batal",
      totalBiaya,
      uangMasuk: 0,
      sisaTagihan: 0,
    };
  }
  const uangMasuk = Math.min(
    totalBiaya,
    Math.max(0, Math.round(sewa.jumlahBayar || 0))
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

export function normalizeWhatsAppNumber(raw: string): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("62")) return digits;
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  if (digits.startsWith("8")) return `62${digits}`;
  return digits;
}

export function buildWhatsAppReceiptText(
  sewa: SewaItem,
  armada?: ArmadaItem | null
): string {
  const pay = getPaymentBreakdown(sewa);
  const mobilNama = armada?.nama ?? "Armada Fajar Trans";
  const platText = armada?.platNomor ? ` (${armada.platNomor})` : "";
  const biayaArmada = sewa.tarifHarian * sewa.durasiHari;

  const lines: string[] = [
    "*NOTA SEWA — FAJAR TRANS MADIUN*",
    `Kode: ${sewa.id}`,
    `Penyewa: ${sewa.namaPenyewa}`,
    `Mobil: ${mobilNama}${platText}`,
    `Paket: ${sewa.tipeSewa}`,
    `Jadwal: ${formatTanggalId(sewa.tanggalMulai)} s.d. ${formatTanggalId(sewa.tanggalSelesai)} (${sewa.durasiHari} hari)`,
  ];

  if (sewa.tujuan) {
    lines.push(`Tujuan: ${sewa.tujuan}`);
  }

  lines.push("");
  lines.push("Rincian Biaya:");
  lines.push(
    `- Sewa ${sewa.durasiHari} hari x ${formatRupiah(sewa.tarifHarian)} = ${formatRupiah(biayaArmada)}`
  );
  if (sewa.biayaTambahan > 0) {
    lines.push(`- Biaya tambahan: ${formatRupiah(sewa.biayaTambahan)}`);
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
  const ym = `${refDate.slice(2, 4)}${refDate.slice(5, 7)}`; // YYMM
  const pattern = new RegExp(`^SW-${ym}-(\\d+)$`);
  const maxNum = data.sewa.reduce((max, item) => {
    const match = item.id.match(pattern);
    return match ? Math.max(max, parseInt(match[1], 10)) : max;
  }, 0);
  return `SW-${ym}-${String(maxNum + 1).padStart(3, "0")}`;
}

export function saveArmada(
  data: RentalData,
  input: ArmadaInput,
  nowIso: string = new Date().toISOString()
): ValidationResult<{ data: RentalData; item: ArmadaItem }> {
  const nama = (input.nama ?? "").trim();
  const platNomor = (input.platNomor ?? "").trim().toUpperCase();
  const catatan = (input.catatan ?? "").trim();
  const tarifHarian = Math.round(Number(input.tarifHarian));

  if (nama.length < 2) {
    return { ok: false, field: "nama", error: "Nama mobil minimal 2 karakter." };
  }
  if (!VALID_KATEGORI.includes(input.kategori)) {
    return { ok: false, field: "kategori", error: "Kategori mobil tidak valid." };
  }
  if (!VALID_TIPE_SEWA.includes(input.tipeDefault)) {
    return {
      ok: false,
      field: "tipeDefault",
      error: "Tipe layanan harus Lepas Kunci atau Dengan Supir.",
    };
  }
  if (!Number.isFinite(tarifHarian) || tarifHarian <= 0) {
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

  const created: ArmadaItem = {
    id: newId,
    nama,
    platNomor,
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
  const exists = data.armada.some((a) => a.id === armadaId);
  if (!exists) {
    return { ok: false, error: "Mobil tidak ditemukan." };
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
  const usedCount = data.sewa.filter((s) => s.armadaId === armadaId).length;
  if (usedCount > 0) {
    return {
      ok: false,
      error: `${target.nama} masih dipakai di ${usedCount} catatan sewa. Hapus catatan sewanya terlebih dahulu atau tandai unit ini sebagai Servis.`,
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
    const alreadyExists = current.armada.some(
      (a) => a.nama.trim().toLowerCase() === car.name.trim().toLowerCase()
    );
    if (alreadyExists) continue;

    const isWithDriver = car.duration.toLowerCase().includes("driver");
    const res = saveArmada(
      current,
      {
        nama: car.name,
        platNomor: "",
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

  return { data: current, addedCount };
}

export function findScheduleConflict(
  sewaList: SewaItem[],
  armadaId: string,
  tanggalMulai: string,
  tanggalSelesai: string,
  excludeId?: string
): SewaItem | null {
  if (!isValidIsoDate(tanggalMulai) || !isValidIsoDate(tanggalSelesai)) {
    return null;
  }
  const startMs = parseIsoDateUtc(tanggalMulai);
  const endMs = parseIsoDateUtc(tanggalSelesai);

  for (const item of sewaList) {
    if (excludeId && item.id === excludeId) continue;
    if (item.armadaId !== armadaId) continue;
    if (item.status === "Batal" || item.status === "Selesai") continue;
    const existStart = parseIsoDateUtc(item.tanggalMulai);
    const existEnd = parseIsoDateUtc(item.tanggalSelesai);
    if (startMs < existEnd && existStart < endMs) {
      return item;
    }
  }
  return null;
}

export function saveSewa(
  data: RentalData,
  input: SewaInput,
  nowIso: string = new Date().toISOString()
): ValidationResult<{ data: RentalData; item: SewaItem }> {
  const namaPenyewa = (input.namaPenyewa ?? "").trim();
  const noWa = (input.noWa ?? "").trim();
  const tujuan = (input.tujuan ?? "").trim();
  const catatan = (input.catatan ?? "").trim();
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
      error: "Tanggal ambil tidak valid.",
    };
  }
  if (!isValidIsoDate(input.tanggalSelesai)) {
    return {
      ok: false,
      field: "tanggalSelesai",
      error: "Tanggal kembali tidak valid.",
    };
  }

  const durasiHari = calculateDaysBetween(
    input.tanggalMulai,
    input.tanggalSelesai
  );
  if (!Number.isInteger(durasiHari) || durasiHari < 1) {
    return {
      ok: false,
      field: "tanggalSelesai",
      error: "Tanggal kembali harus minimal 1 hari setelah tanggal ambil.",
    };
  }
  if (durasiHari > 90) {
    return {
      ok: false,
      field: "tanggalSelesai",
      error: "Durasi sewa maksimal 90 hari per catatan.",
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
    input.tarifHarian !== undefined && Number(input.tarifHarian) > 0
      ? Math.round(Number(input.tarifHarian))
      : armada.tarifHarian;

  const biayaTambahan = Math.round(Number(input.biayaTambahan ?? 0));
  if (!Number.isFinite(biayaTambahan) || biayaTambahan < 0) {
    return {
      ok: false,
      field: "biayaTambahan",
      error: "Biaya tambahan tidak boleh negatif.",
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

  // Cek bentrok jadwal hanya untuk pesanan aktif (Booking / Berjalan)
  if (status === "Booking" || status === "Berjalan") {
    const conflict = findScheduleConflict(
      data.sewa,
      armada.id,
      input.tanggalMulai,
      input.tanggalSelesai,
      input.id
    );
    if (conflict) {
      return {
        ok: false,
        field: "tanggalMulai",
        error: `${armada.nama} sudah dipesan oleh ${conflict.namaPenyewa} pada ${formatTanggalId(conflict.tanggalMulai)} s.d. ${formatTanggalId(conflict.tanggalSelesai)}.`,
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
      noWa,
      tanggalMulai: input.tanggalMulai,
      tanggalSelesai: input.tanggalSelesai,
      durasiHari,
      tipeSewa: input.tipeSewa,
      tarifHarian: cost.tarifHarian,
      biayaTambahan: cost.biayaTambahan,
      diskonNominal: cost.diskonNominal,
      totalBiaya: cost.totalBiaya,
      jumlahBayar,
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

  const created: SewaItem = {
    id: newId,
    armadaId: armada.id,
    namaPenyewa,
    noWa,
    tanggalMulai: input.tanggalMulai,
    tanggalSelesai: input.tanggalSelesai,
    durasiHari,
    tipeSewa: input.tipeSewa,
    tarifHarian: cost.tarifHarian,
    biayaTambahan: cost.biayaTambahan,
    diskonNominal: cost.diskonNominal,
    totalBiaya: cost.totalBiaya,
    jumlahBayar,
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

export function getArmadaLiveStatuses(
  data: RentalData,
  todayIso: string = getTodayWib()
): ArmadaLiveStatus[] {
  return data.armada.map((armada) => {
    const related = data.sewa.filter((s) => s.armadaId === armada.id);
    const valid = related.filter((s) => s.status !== "Batal");
    const sewaAktif = related.find((s) => s.status === "Berjalan") ?? null;
    const bookingTerdekat =
      related
        .filter((s) => s.status === "Booking" && s.tanggalSelesai >= todayIso)
        .sort((a, b) => a.tanggalMulai.localeCompare(b.tanggalMulai))[0] ?? null;

    let statusTampil: "Siap" | "Dipakai" | "Servis" = "Siap";
    if (armada.kondisi === "Servis") {
      statusTampil = "Servis";
    } else if (sewaAktif) {
      statusTampil = "Dipakai";
    }

    const totalHariSewa = valid.reduce((sum, s) => sum + s.durasiHari, 0);
    const totalPemasukan = valid.reduce(
      (sum, s) => sum + getPaymentBreakdown(s).uangMasuk,
      0
    );

    return {
      armada,
      statusTampil,
      sewaAktif,
      bookingTerdekat,
      jumlahTrip: valid.length,
      totalHariSewa,
      totalPemasukan,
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
      return a.tanggalMulai.localeCompare(b.tanggalMulai);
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
    tagihanAktif,
  };
}

export function buildRecapReport(
  data: RentalData,
  bulanDipilih: string = "ALL"
): RecapReport {
  const monthSet = new Set<string>();
  for (const s of data.sewa) {
    if (isValidIsoDate(s.tanggalMulai)) {
      monthSet.add(s.tanggalMulai.slice(0, 7));
    }
  }
  const daftarBulan = Array.from(monthSet)
    .sort((a, b) => b.localeCompare(a))
    .map((key) => ({ key, label: formatBulanId(key) }));

  const filtered =
    bulanDipilih === "ALL"
      ? data.sewa
      : data.sewa.filter((s) => s.tanggalMulai.slice(0, 7) === bulanDipilih);

  let totalSewa = 0;
  let totalBatal = 0;
  let totalHari = 0;
  let totalTagihan = 0;
  let uangMasuk = 0;
  let sisaTagihan = 0;

  const monthMap = new Map<string, MonthlyRecapRow>();

  for (const s of filtered) {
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

  const perBulan = Array.from(monthMap.values()).sort((a, b) =>
    b.bulanKey.localeCompare(a.bulanKey)
  );

  const validFiltered = filtered.filter((s) => s.status !== "Batal");
  const perArmada: ArmadaRecapRow[] = data.armada
    .map((arm) => {
      const rows = validFiltered.filter((s) => s.armadaId === arm.id);
      const days = rows.reduce((sum, r) => sum + r.durasiHari, 0);
      const billed = rows.reduce((sum, r) => sum + r.totalBiaya, 0);
      const paid = rows.reduce(
        (sum, r) => sum + getPaymentBreakdown(r).uangMasuk,
        0
      );
      return {
        armadaId: arm.id,
        namaArmada: arm.nama,
        platNomor: arm.platNomor,
        kategori: arm.kategori,
        jumlahTrip: rows.length,
        totalHari: days,
        totalTagihan: billed,
        uangMasuk: paid,
      };
    })
    .sort((a, b) => b.uangMasuk - a.uangMasuk || b.jumlahTrip - a.jumlahTrip);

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
        noWa: s.noWa,
        jumlahSewa: 1,
        terakhirSewa: s.tanggalMulai,
      });
    } else {
      prev.jumlahSewa += 1;
      if (s.tanggalMulai > prev.terakhirSewa) {
        prev.terakhirSewa = s.tanggalMulai;
        if (s.noWa) prev.noWa = s.noWa;
      }
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    b.terakhirSewa.localeCompare(a.terakhirSewa)
  );
}

// === VALIDASI, BACKUP JSON, & EKSPOR CSV ===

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

  let rebuilt = createEmptyRentalData(
    typeof value.updatedAt === "string" ? value.updatedAt : undefined
  );

  const seenArmada = new Set<string>();
  for (let i = 0; i < value.armada.length; i += 1) {
    const row = value.armada[i];
    if (!isPlainObject(row)) {
      return { ok: false, error: `Data mobil baris ${i + 1} rusak.` };
    }
    const id = typeof row.id === "string" ? row.id.trim() : "";
    if (!id || seenArmada.has(id)) {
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
        kategori: row.kategori as ArmadaKategori,
        tipeDefault: row.tipeDefault as TipeSewa,
        tarifHarian: Number(row.tarifHarian),
        kondisi: (row.kondisi as ArmadaKondisi) ?? "Siap",
        catatan: String(row.catatan ?? ""),
      },
      typeof row.createdAt === "string" ? row.createdAt : rebuilt.updatedAt
    );
    if (!res.ok) {
      return { ok: false, error: `Mobil '${id}': ${res.error}` };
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
    if (!id || seenSewa.has(id)) {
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
        noWa: String(row.noWa ?? ""),
        tanggalMulai: String(row.tanggalMulai ?? ""),
        tanggalSelesai: String(row.tanggalSelesai ?? ""),
        tipeSewa: row.tipeSewa as TipeSewa,
        tarifHarian: Number(row.tarifHarian),
        biayaTambahan: Number(row.biayaTambahan ?? 0),
        diskonNominal: Number(row.diskonNominal ?? 0),
        jumlahBayar: Number(row.jumlahBayar ?? 0),
        status: row.status as SewaStatus,
        tujuan: String(row.tujuan ?? ""),
        catatan: String(row.catatan ?? ""),
      },
      typeof row.updatedAt === "string" ? row.updatedAt : rebuilt.updatedAt
    );
    if (!res.ok) {
      return { ok: false, error: `Sewa '${id}': ${res.error}` };
    }
    if (typeof row.createdAt === "string") {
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
    version: 2,
    exportedAt,
    checksum: computeChecksum(JSON.stringify(snapshot)),
    data: snapshot,
  };
  return JSON.stringify(envelope, null, 2);
}

export function parseBackupJson(jsonText: string): ValidationResult<RentalData> {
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

  const candidate =
    parsed.app === "fajartrans-ops" && isPlainObject(parsed.data)
      ? parsed.data
      : parsed;

  return validateRentalData(candidate);
}

function escapeCsvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function exportSewaToCsv(data: RentalData): string {
  const armadaMap = new Map(data.armada.map((a) => [a.id, a]));
  const headers = [
    "Kode",
    "Status",
    "Penyewa",
    "No WA",
    "Mobil",
    "Plat Nomor",
    "Paket",
    "Tanggal Ambil",
    "Tanggal Kembali",
    "Durasi (Hari)",
    "Total (Rp)",
    "Sudah Dibayar (Rp)",
    "Sisa Tagihan (Rp)",
    "Status Bayar",
    "Tujuan",
    "Catatan",
  ];

  const sorted = [...data.sewa].sort((a, b) =>
    b.tanggalMulai.localeCompare(a.tanggalMulai)
  );

  const lines = [headers.map(escapeCsvCell).join(",")];
  for (const s of sorted) {
    const arm = armadaMap.get(s.armadaId);
    const pay = getPaymentBreakdown(s);
    lines.push(
      [
        s.id,
        s.status,
        s.namaPenyewa,
        s.noWa,
        arm?.nama ?? "",
        arm?.platNomor ?? "",
        s.tipeSewa,
        s.tanggalMulai,
        s.tanggalSelesai,
        s.durasiHari,
        s.totalBiaya,
        pay.uangMasuk,
        pay.sisaTagihan,
        pay.status,
        s.tujuan,
        s.catatan,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  return `\uFEFF${lines.join("\r\n")}`;
}
