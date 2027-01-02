"use client";

import { useMemo, useState } from "react";
import {
  addDaysToIsoDate,
  buildSewaInvoiceModel,
  buildWhatsAppReceiptText,
  buildWhatsAppUrl,
  calculateRentalCost,
  calculateRentalDurationDays,
  DEFAULT_JAM_BERANGKAT,
  DEFAULT_JAM_PULANG,
  findActiveContractConflict,
  findScheduleConflict,
  formatRupiah,
  formatTanggalId,
  getKnownCustomers,
  getPaymentBreakdown,
  getTodayWib,
} from "@/lib/admin";
import type {
  RentalData,
  SewaInput,
  SewaItem,
  SewaStatus,
  TipeSewa,
} from "@/lib/admin";
import InvoicePreviewModal from "./InvoicePreviewModal";
import {
  AlertCircle,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  FileText,
  MessageCircle,
  Play,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
  XCircle,
} from "lucide-react";

interface SewaSectionProps {
  data: RentalData;
  busy: boolean;
  initialOpenCreate?: boolean;
  onGoToArmada: () => void;
  onGoToSettings: () => void;
  onSaveSewa: (input: SewaInput) => Promise<{ ok: boolean; error?: string }>;
  onUpdateStatus: (sewaId: string, status: SewaStatus) => void;
  onRecordPayment: (
    sewaId: string,
    jumlahBayarBaru: number
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteSewa: (sewaId: string) => void;
}

type FilterKey =
  | "SEMUA"
  | "Booking"
  | "Berjalan"
  | "Selesai"
  | "BELUM_LUNAS"
  | "Batal";

const INPUT_CLS =
  "w-full h-10 rounded-xl border border-[#D8D4CA] bg-white px-3 text-sm text-[#1A1916] placeholder:text-[#9D9A90] focus:border-[#C27200] focus:outline-none";

function buildDefaultForm(data: RentalData): SewaInput {
  const today = getTodayWib();
  const activeContractIds = new Set(
    (data.kontrak ?? [])
      .filter((k) => k.status === "Aktif")
      .map((k) => k.armadaId)
  );
  const firstReady =
    data.armada.find(
      (a) => a.kondisi === "Siap" && !activeContractIds.has(a.id)
    ) ?? data.armada[0];
  return {
    armadaId: firstReady?.id ?? "",
    namaPenyewa: "",
    instansiPenyewa: "",
    alamatPenyewa: "",
    noWa: "",
    tanggalMulai: today,
    jamMulai: DEFAULT_JAM_BERANGKAT,
    tanggalSelesai: addDaysToIsoDate(today, 1),
    jamSelesai: DEFAULT_JAM_PULANG,
    tipeSewa: firstReady?.tipeDefault ?? "Lepas Kunci",
    tarifHarian: firstReady?.tarifHarian ?? 0,
    biayaTambahan: 0,
    keteranganTambahan: "",
    diskonNominal: 0,
    jumlahBayar: 0,
    metodeBayar: "",
    status: "Booking",
    tujuan: "",
    catatan: "",
  };
}

export default function SewaSection({
  data,
  busy,
  initialOpenCreate = false,
  onGoToArmada,
  onGoToSettings,
  onSaveSewa,
  onUpdateStatus,
  onRecordPayment,
  onDeleteSewa,
}: SewaSectionProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("SEMUA");

  const [formOpen, setFormOpen] = useState(() =>
    Boolean(initialOpenCreate && data.armada.length > 0)
  );
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<SewaInput>(() => buildDefaultForm(data));
  const [showCorporateFields, setShowCorporateFields] = useState(false);
  const [formError, setFormError] = useState("");

  const [payModalItem, setPayModalItem] = useState<SewaItem | null>(null);
  const [payAddAmount, setPayAddAmount] = useState<number>(0);
  const [payError, setPayError] = useState("");

  const [waModalItem, setWaModalItem] = useState<SewaItem | null>(null);
  const [copiedWa, setCopiedWa] = useState(false);

  const [invoiceModalItem, setInvoiceModalItem] = useState<SewaItem | null>(
    null
  );

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const armadaMap = useMemo(
    () => new Map(data.armada.map((a) => [a.id, a])),
    [data.armada]
  );

  const activeContractIds = useMemo(
    () =>
      new Set(
        (data.kontrak ?? [])
          .filter((k) => k.status === "Aktif")
          .map((k) => k.armadaId)
      ),
    [data.kontrak]
  );

  const knownCustomers = useMemo(
    () => getKnownCustomers(data.sewa),
    [data.sewa]
  );

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...data.sewa]
      .sort((a, b) => {
        if (a.tanggalMulai !== b.tanggalMulai) {
          return b.tanggalMulai.localeCompare(a.tanggalMulai);
        }
        if (a.jamMulai !== b.jamMulai) {
          return b.jamMulai.localeCompare(a.jamMulai);
        }
        return b.id.localeCompare(a.id);
      })
      .filter((item) => {
        const pay = getPaymentBreakdown(item);
        if (filter === "BELUM_LUNAS") {
          if (item.status === "Batal" || pay.sisaTagihan <= 0) return false;
        } else if (filter !== "SEMUA" && item.status !== filter) {
          return false;
        }

        if (!q) return true;
        const arm = armadaMap.get(item.armadaId);
        const hay = [
          item.id,
          item.namaPenyewa,
          item.instansiPenyewa,
          item.noWa,
          arm?.nama ?? "",
          arm?.platNomor ?? "",
          item.tujuan,
          item.catatan,
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });
  }, [data.sewa, filter, search, armadaMap]);

  const counts = useMemo(() => {
    let booking = 0;
    let berjalan = 0;
    let selesai = 0;
    let belumLunas = 0;
    let batal = 0;
    for (const s of data.sewa) {
      if (s.status === "Booking") booking += 1;
      else if (s.status === "Berjalan") berjalan += 1;
      else if (s.status === "Selesai") selesai += 1;
      else if (s.status === "Batal") batal += 1;
      if (s.status !== "Batal" && getPaymentBreakdown(s).sisaTagihan > 0) {
        belumLunas += 1;
      }
    }
    return {
      all: data.sewa.length,
      booking,
      berjalan,
      selesai,
      belumLunas,
      batal,
    };
  }, [data.sewa]);

  const openCreateModal = () => {
    if (data.armada.length === 0) {
      onGoToArmada();
      return;
    }
    setEditingId(undefined);
    setForm(buildDefaultForm(data));
    setShowCorporateFields(false);
    setFormError("");
    setFormOpen(true);
  };

  const openEditModal = (item: SewaItem) => {
    setEditingId(item.id);
    setForm({
      id: item.id,
      armadaId: item.armadaId,
      namaPenyewa: item.namaPenyewa,
      instansiPenyewa: item.instansiPenyewa,
      alamatPenyewa: item.alamatPenyewa,
      noWa: item.noWa,
      tanggalMulai: item.tanggalMulai,
      jamMulai: item.jamMulai || DEFAULT_JAM_BERANGKAT,
      tanggalSelesai: item.tanggalSelesai,
      jamSelesai: item.jamSelesai || DEFAULT_JAM_PULANG,
      tipeSewa: item.tipeSewa,
      tarifHarian: item.tarifHarian,
      biayaTambahan: item.biayaTambahan,
      keteranganTambahan: item.keteranganTambahan,
      diskonNominal: item.diskonNominal,
      jumlahBayar: item.jumlahBayar,
      metodeBayar: item.metodeBayar,
      status: item.status,
      tujuan: item.tujuan,
      catatan: item.catatan,
    });
    setShowCorporateFields(
      Boolean(
        item.instansiPenyewa ||
          item.alamatPenyewa ||
          item.keteranganTambahan ||
          item.metodeBayar
      )
    );
    setFormError("");
    setFormOpen(true);
  };

  const selectedArmada = armadaMap.get(form.armadaId);
  const jamMulaiVal = form.jamMulai || DEFAULT_JAM_BERANGKAT;
  const jamSelesaiVal = form.jamSelesai || DEFAULT_JAM_PULANG;
  const rawDurasi = calculateRentalDurationDays(
    form.tanggalMulai,
    jamMulaiVal,
    form.tanggalSelesai,
    jamSelesaiVal
  );
  const durasiValid = Number.isInteger(rawDurasi) && rawDurasi >= 1;
  const durasiHari = durasiValid ? rawDurasi : 1;
  const isSameDay = form.tanggalMulai === form.tanggalSelesai;

  const liveCost = calculateRentalCost({
    tarifHarian: form.tarifHarian || selectedArmada?.tarifHarian || 0,
    durasiHari,
    biayaTambahan: form.biayaTambahan,
    diskonNominal: form.diskonNominal,
  });

  const liveConflictText = (() => {
    if (
      !form.armadaId ||
      !durasiValid ||
      (form.status && form.status !== "Booking" && form.status !== "Berjalan")
    ) {
      return null;
    }
    const contractConflict = findActiveContractConflict(
      data.kontrak ?? [],
      form.armadaId,
      form.tanggalMulai,
      form.tanggalSelesai
    );
    if (contractConflict) {
      return `Unit sedang masuk kontrak (${contractConflict.namaPihak}) s.d. ${formatTanggalId(contractConflict.tanggalSelesai)}.`;
    }
    const sewaConflict = findScheduleConflict(
      data.sewa,
      form.armadaId,
      form.tanggalMulai,
      form.tanggalSelesai,
      editingId,
      jamMulaiVal,
      jamSelesaiVal
    );
    if (sewaConflict) {
      return `Jadwal bentrok dengan pesanan ${sewaConflict.namaPenyewa} (${formatTanggalId(sewaConflict.tanggalMulai)} ${sewaConflict.jamMulai} – ${formatTanggalId(sewaConflict.tanggalSelesai)} ${sewaConflict.jamSelesai}).`;
    }
    return null;
  })();

  const handleSelectArmada = (armadaId: string) => {
    const arm = armadaMap.get(armadaId);
    setForm((prev) => ({
      ...prev,
      armadaId,
      tarifHarian: arm?.tarifHarian ?? prev.tarifHarian,
      tipeSewa: arm?.tipeDefault ?? prev.tipeSewa,
    }));
  };

  const handleNameChange = (namaPenyewa: string) => {
    const matched = knownCustomers.find(
      (c) => c.namaPenyewa.toLowerCase() === namaPenyewa.trim().toLowerCase()
    );
    setForm((prev) => ({
      ...prev,
      namaPenyewa,
      noWa: !prev.noWa && matched?.noWa ? matched.noWa : prev.noWa,
      instansiPenyewa:
        !prev.instansiPenyewa && matched?.instansiPenyewa
          ? matched.instansiPenyewa
          : prev.instansiPenyewa,
      alamatPenyewa:
        !prev.alamatPenyewa && matched?.alamatPenyewa
          ? matched.alamatPenyewa
          : prev.alamatPenyewa,
    }));
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const res = await onSaveSewa({ ...form, id: editingId });
    if (!res.ok) {
      setFormError(res.error ?? "Gagal menyimpan catatan sewa.");
      return;
    }
    setFormOpen(false);
  };

  const openPayModal = (item: SewaItem) => {
    const pay = getPaymentBreakdown(item);
    setPayModalItem(item);
    setPayAddAmount(pay.sisaTagihan);
    setPayError("");
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalItem) return;
    setPayError("");
    const nextPaid = Math.max(
      0,
      Math.min(payModalItem.totalBiaya, payModalItem.jumlahBayar + payAddAmount)
    );
    const res = await onRecordPayment(payModalItem.id, nextPaid);
    if (!res.ok) {
      setPayError(res.error ?? "Gagal mencatat pembayaran.");
      return;
    }
    setPayModalItem(null);
  };

  const handleCopyWa = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWa(true);
      setTimeout(() => setCopiedWa(false), 2000);
    } catch {
      // Abaikan jika browser memblokir clipboard
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1A1916] tracking-tight">
            Catatan Sewa
          </h1>
          <p className="text-sm text-[#615F58] mt-0.5">
            {data.sewa.length} total pesanan &middot; {counts.berjalan} sedang
            jalan &middot; {counts.belumLunas} belum lunas
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="self-start sm:self-auto h-10 px-4 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#F0A500]" />
          Catat Sewa
        </button>
      </div>

      {/* Pencarian & Filter */}
      <div className="no-print space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#7A786F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama penyewa, instansi, no WA, mobil, plat, atau tujuan..."
            className="w-full h-11 rounded-xl border border-[#E6E3DC] bg-white pl-10 pr-4 text-sm text-[#1A1916] placeholder:text-[#9D9A90] focus:border-[#C27200] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "SEMUA" as const, label: `Semua (${counts.all})` },
            { id: "Booking" as const, label: `Booking (${counts.booking})` },
            {
              id: "Berjalan" as const,
              label: `Sedang Jalan (${counts.berjalan})`,
            },
            {
              id: "BELUM_LUNAS" as const,
              label: `Belum Lunas (${counts.belumLunas})`,
            },
            { id: "Selesai" as const, label: `Selesai (${counts.selesai})` },
            { id: "Batal" as const, label: `Batal (${counts.batal})` },
          ].map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setFilter(chip.id)}
              className={`h-8 px-3 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                filter === chip.id
                  ? "bg-[#1A1916] text-white"
                  : "bg-white border border-[#E6E3DC] text-[#615F58] hover:text-[#1A1916]"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Daftar Sewa */}
      <div className="no-print">
        {data.armada.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E6E3DC] p-8 text-center">
            <CalendarDays className="w-8 h-8 text-[#9D9A90] mx-auto" />
            <h2 className="text-base font-semibold text-[#1A1916] mt-3">
              Tambahkan mobil dulu sebelum mencatat sewa
            </h2>
            <p className="text-sm text-[#615F58] mt-1">
              Daftar armada masih kosong. Masukkan minimal 1 mobil di menu
              Armada.
            </p>
            <button
              type="button"
              onClick={onGoToArmada}
              className="mt-4 h-10 px-4 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium cursor-pointer"
            >
              Buka Menu Armada
            </button>
          </div>
        ) : filteredList.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E6E3DC] p-8 text-center">
            <CalendarDays className="w-8 h-8 text-[#9D9A90] mx-auto" />
            <h2 className="text-base font-semibold text-[#1A1916] mt-3">
              {data.sewa.length === 0
                ? "Belum ada catatan sewa"
                : "Tidak ada sewa yang cocok dengan filter"}
            </h2>
            <p className="text-sm text-[#615F58] mt-1">
              {data.sewa.length === 0
                ? "Klik Catat Sewa untuk mencatat pesanan pertama Fajar Trans."
                : "Coba ubah kata kunci pencarian atau pilih filter Semua."}
            </p>
            {data.sewa.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 h-10 px-4 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#F0A500]" />
                Catat Sewa Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredList.map((item) => {
              const arm = armadaMap.get(item.armadaId);
              const pay = getPaymentBreakdown(item);

              const statusBadge =
                item.status === "Berjalan"
                  ? "bg-sky-50 text-sky-700"
                  : item.status === "Booking"
                    ? "bg-amber-50 text-amber-800"
                    : item.status === "Selesai"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-neutral-100 text-neutral-500";

              const payBadge =
                pay.status === "Lunas"
                  ? "bg-emerald-50 text-emerald-700"
                  : pay.status === "DP"
                    ? "bg-amber-50 text-amber-800"
                    : pay.status === "Batal"
                      ? "bg-neutral-100 text-neutral-500"
                      : "bg-red-50 text-red-700";

              return (
                <article
                  key={item.id}
                  className="bg-white rounded-2xl border border-[#E6E3DC] p-4 sm:p-5 space-y-3.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center flex-wrap gap-2">
                        <h3 className="text-base font-semibold text-[#1A1916]">
                          {item.namaPenyewa}
                        </h3>
                        {item.instansiPenyewa && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#F7F6F2] text-[#373631] border border-[#E6E3DC]">
                            {item.instansiPenyewa}
                          </span>
                        )}
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${statusBadge}`}
                        >
                          {item.status === "Berjalan"
                            ? "Sedang Jalan"
                            : item.status}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${payBadge}`}
                        >
                          {pay.status}
                        </span>
                      </div>
                      <p className="text-xs text-[#615F58]">
                        {arm?.nama ?? "Mobil"}
                        {arm?.platNomor ? ` (${arm.platNomor})` : ""} &middot;{" "}
                        {item.tipeSewa} &middot; {item.id}
                        {item.noWa ? ` · ${item.noWa}` : ""}
                      </p>
                    </div>

                    <div className="sm:text-right shrink-0">
                      <p className="text-base font-semibold text-[#1A1916] tabular-nums">
                        {formatRupiah(item.totalBiaya)}
                      </p>
                      {item.status !== "Batal" && pay.sisaTagihan > 0 ? (
                        <p className="text-xs text-amber-700 tabular-nums">
                          Masuk {formatRupiah(pay.uangMasuk)} &middot; Sisa{" "}
                          <strong>{formatRupiah(pay.sisaTagihan)}</strong>
                        </p>
                      ) : item.status !== "Batal" ? (
                        <p className="text-xs text-emerald-700">Sudah lunas</p>
                      ) : (
                        <p className="text-xs text-[#7A786F]">Dibatalkan</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#373631]">
                    <span>
                      <strong>Berangkat:</strong>{" "}
                      {formatTanggalId(item.tanggalMulai)}, {item.jamMulai} WIB
                    </span>
                    <span>
                      <strong>Pulang:</strong>{" "}
                      {formatTanggalId(item.tanggalSelesai)}, {item.jamSelesai}{" "}
                      WIB ({item.durasiHari} hari)
                    </span>
                    {item.tujuan && (
                      <span>
                        <strong>Tujuan:</strong> {item.tujuan}
                      </span>
                    )}
                    {item.catatan && (
                      <span className="text-[#615F58]">
                        <strong>Catatan:</strong> {item.catatan}
                      </span>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#EEECE6] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.status === "Booking" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onUpdateStatus(item.id, "Berjalan")}
                          className="h-8 px-3 rounded-lg bg-[#1A1916] hover:bg-[#2F2D28] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Play className="w-3 h-3" />
                          Mulai Sewa
                        </button>
                      )}

                      {item.status === "Berjalan" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onUpdateStatus(item.id, "Selesai")}
                          className="h-8 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Selesai
                        </button>
                      )}

                      {item.status !== "Batal" && pay.sisaTagihan > 0 && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openPayModal(item)}
                          className="h-8 px-3 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          Catat Bayar
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setInvoiceModalItem(item)}
                        className="h-8 px-3 rounded-lg border border-[#E5C687] bg-[#FEF8EC] hover:bg-[#FCEFCC] text-[#8A4F00] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Invoice PDF
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setWaModalItem(item);
                          setCopiedWa(false);
                        }}
                        className="h-8 px-3 rounded-lg border border-[#D8D4CA] bg-white hover:bg-[#F7F6F2] text-[#1A1916] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-700" />
                        Nota WA
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="h-8 px-2.5 rounded-lg text-xs font-medium text-[#615F58] hover:text-[#1A1916] hover:bg-[#F7F6F2] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>

                      {(item.status === "Booking" ||
                        item.status === "Berjalan") && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onUpdateStatus(item.id, "Batal")}
                          className="h-8 px-2.5 rounded-lg text-xs font-medium text-[#615F58] hover:text-amber-800 hover:bg-amber-50 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Batal
                        </button>
                      )}

                      {confirmDeleteId === item.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              onDeleteSewa(item.id);
                              setConfirmDeleteId(null);
                            }}
                            className="h-8 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-8 px-2 rounded-lg text-xs text-[#615F58] hover:bg-[#F7F6F2] cursor-pointer"
                          >
                            Tutup
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Hapus sewa ${item.namaPenyewa}`}
                          className="h-8 px-2 rounded-lg text-xs text-[#615F58] hover:text-red-700 hover:bg-red-50 inline-flex items-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* === MODAL FORM CATAT / EDIT SEWA === */}
      {formOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-[#E6E3DC] shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-5 py-4 border-b border-[#EEECE6] flex items-center justify-between z-10">
              <h2 className="text-base font-semibold text-[#1A1916]">
                {editingId ? `Edit Sewa (${editingId})` : "Catat Sewa Baru"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup form sewa"
                className="p-1.5 rounded-lg text-[#615F58] hover:bg-[#F7F6F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-5 space-y-4">
              {/* Penyewa */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Nama Penyewa *
                  </label>
                  <input
                    type="text"
                    required
                    list="penyewa-sebelumnya"
                    value={form.namaPenyewa}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="Nama lengkap penyewa"
                    className={INPUT_CLS}
                  />
                  <datalist id="penyewa-sebelumnya">
                    {knownCustomers.map((c) => (
                      <option
                        key={`${c.namaPenyewa}-${c.noWa}`}
                        value={c.namaPenyewa}
                      />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    No. WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={form.noWa ?? ""}
                    onChange={(e) => setForm({ ...form, noWa: e.target.value })}
                    placeholder="0812xxxxxxxx"
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              {/* Toggle detail Kantor / Instansi untuk Invoice Resmi */}
              <div className="rounded-xl border border-[#E6E3DC] bg-[#FAF9F6] p-3">
                <button
                  type="button"
                  onClick={() => setShowCorporateFields((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-medium text-[#373631] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#C27200]" />
                    Detail Instansi / Kantor &amp; Invoice (opsional)
                  </span>
                  <span className="text-[#C27200]">
                    {showCorporateFields ? "Sembunyikan" : "+ Isi"}
                  </span>
                </button>

                {showCorporateFields && (
                  <div className="mt-3 pt-3 border-t border-[#EEECE6] space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-[#373631] mb-1">
                          Nama Kantor / Perusahaan
                        </label>
                        <input
                          type="text"
                          value={form.instansiPenyewa ?? ""}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              instansiPenyewa: e.target.value,
                            })
                          }
                          placeholder="Misal: PT KAI / Dinas PU Madiun"
                          className={INPUT_CLS}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#373631] mb-1">
                          Metode Pembayaran
                        </label>
                        <input
                          type="text"
                          value={form.metodeBayar ?? ""}
                          onChange={(e) =>
                            setForm({ ...form, metodeBayar: e.target.value })
                          }
                          placeholder="Transfer BCA / Tunai / QRIS"
                          className={INPUT_CLS}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#373631] mb-1">
                        Alamat Penagihan (Invoice)
                      </label>
                      <input
                        type="text"
                        value={form.alamatPenyewa ?? ""}
                        onChange={(e) =>
                          setForm({ ...form, alamatPenyewa: e.target.value })
                        }
                        placeholder="Alamat instansi atau pelanggan"
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#373631] mb-1">
                        Keterangan Biaya Tambahan (jika ada)
                      </label>
                      <input
                        type="text"
                        value={form.keteranganTambahan ?? ""}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            keteranganTambahan: e.target.value,
                          })
                        }
                        placeholder="Misal: Jasa Supir, Overtime, Antar-Jemput Bandara"
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Mobil & Paket */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Mobil *
                  </label>
                  <select
                    required
                    value={form.armadaId}
                    onChange={(e) => handleSelectArmada(e.target.value)}
                    className={INPUT_CLS}
                  >
                    {data.armada.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nama}
                        {a.warna ? ` · ${a.warna}` : ""}
                        {a.platNomor ? ` (${a.platNomor})` : ""} —{" "}
                        {formatRupiah(a.tarifHarian)}
                        {activeContractIds.has(a.id) ? " [Kontrak]" : ""}
                        {a.kondisi === "Servis" ? " [Servis]" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Paket Sewa
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["Lepas Kunci", "Dengan Supir"] as TipeSewa[]).map(
                      (tipe) => (
                        <button
                          key={tipe}
                          type="button"
                          onClick={() => setForm({ ...form, tipeSewa: tipe })}
                          className={`h-10 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                            form.tipeSewa === tipe
                              ? "bg-[#1A1916] text-white border-[#1A1916]"
                              : "bg-white text-[#615F58] border-[#D8D4CA] hover:text-[#1A1916]"
                          }`}
                        >
                          {tipe}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>

              {selectedArmada?.kondisi === "Servis" && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900">
                  Catatan: {selectedArmada.nama} saat ini ditandai{" "}
                  <strong>Servis</strong>. Pastikan unit sudah siap pada jadwal
                  berangkat.
                </div>
              )}

              {/* Jadwal */}
              <div className="space-y-3 rounded-xl bg-[#FAF9F6] border border-[#EEECE6] p-3.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-[#373631] mb-1">
                      Tgl Berangkat *
                    </label>
                    <input
                      type="date"
                      required
                      value={form.tanggalMulai}
                      onChange={(e) => {
                        const start = e.target.value;
                        const nextEnd = isSameDay
                          ? start
                          : addDaysToIsoDate(start, durasiHari);
                        setForm({
                          ...form,
                          tanggalMulai: start,
                          tanggalSelesai: nextEnd,
                        });
                      }}
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#373631] mb-1">
                      Jam Berangkat *
                    </label>
                    <input
                      type="time"
                      required
                      value={jamMulaiVal}
                      onChange={(e) => {
                        const nextJam = e.target.value || DEFAULT_JAM_BERANGKAT;
                        setForm((prev) => ({
                          ...prev,
                          jamMulai: nextJam,
                          jamSelesai:
                            prev.tanggalMulai !== prev.tanggalSelesai &&
                            prev.jamSelesai === prev.jamMulai
                              ? nextJam
                              : prev.jamSelesai,
                        }));
                      }}
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-[#373631] mb-1">
                      Tgl Pulang * ({durasiValid ? `${durasiHari} hr` : "cek"})
                    </label>
                    <input
                      type="date"
                      required
                      min={form.tanggalMulai}
                      value={form.tanggalSelesai}
                      onChange={(e) =>
                        setForm({ ...form, tanggalSelesai: e.target.value })
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#373631] mb-1">
                      Jam Pulang *
                    </label>
                    <input
                      type="time"
                      required
                      value={jamSelesaiVal}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          jamSelesai: e.target.value || DEFAULT_JAM_PULANG,
                        })
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#7A786F] mr-1">
                    Cepat:
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        tanggalSelesai: form.tanggalMulai,
                        jamMulai: form.jamMulai || "08:00",
                        jamSelesai:
                          (form.jamMulai || "08:00") < "20:00"
                            ? "20:00"
                            : "23:00",
                      })
                    }
                    className={`h-7 px-2.5 rounded-lg text-xs border cursor-pointer ${
                      isSameDay && durasiValid
                        ? "bg-[#1A1916] text-white border-[#1A1916]"
                        : "bg-white text-[#615F58] border-[#E6E3DC] hover:border-[#1A1916]"
                    }`}
                  >
                    PP (Hari ini)
                  </button>
                  {[1, 2, 3, 5, 7].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          tanggalSelesai: addDaysToIsoDate(
                            form.tanggalMulai,
                            d
                          ),
                          jamSelesai: form.jamMulai || DEFAULT_JAM_PULANG,
                        })
                      }
                      className={`h-7 px-2.5 rounded-lg text-xs border cursor-pointer ${
                        !isSameDay && durasiValid && durasiHari === d
                          ? "bg-[#1A1916] text-white border-[#1A1916]"
                          : "bg-white text-[#615F58] border-[#E6E3DC] hover:border-[#1A1916]"
                      }`}
                    >
                      {d} hari
                    </button>
                  ))}
                </div>

                {!durasiValid && (
                  <p className="text-xs text-red-700">
                    Waktu pulang harus lebih akhir dari waktu berangkat.
                  </p>
                )}
              </div>

              {liveConflictText && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{liveConflictText}</span>
                </div>
              )}

              {/* Harga, Tambahan, Potongan */}
              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Tarif / Hari
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={form.tarifHarian ?? 0}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tarifHarian: Number(e.target.value) || 0,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Tambahan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={form.biayaTambahan ?? 0}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        biayaTambahan: Number(e.target.value) || 0,
                      })
                    }
                    placeholder="Supir / overtime"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Potongan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    value={form.diskonNominal ?? 0}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        diskonNominal: Number(e.target.value) || 0,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              {/* Ringkasan Total & Pembayaran */}
              <div className="rounded-xl bg-[#F7F6F2] border border-[#E6E3DC] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#615F58]">
                    Total ({durasiHari} hr &times;{" "}
                    {formatRupiah(liveCost.tarifHarian)})
                  </span>
                  <span className="text-lg font-semibold text-[#1A1916] tabular-nums">
                    {formatRupiah(liveCost.totalBiaya)}
                  </span>
                </div>

                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-medium text-[#373631]">
                      Sudah Dibayar (Rp)
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, jumlahBayar: 0 })}
                        className="px-2 py-0.5 rounded-md bg-white border border-[#D8D4CA] text-[11px] text-[#373631] hover:bg-neutral-50 cursor-pointer"
                      >
                        Belum
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            jumlahBayar: Math.round(liveCost.totalBiaya * 0.5),
                          })
                        }
                        className="px-2 py-0.5 rounded-md bg-white border border-[#D8D4CA] text-[11px] text-[#373631] hover:bg-neutral-50 cursor-pointer"
                      >
                        DP 50%
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({ ...form, jumlahBayar: liveCost.totalBiaya })
                        }
                        className="px-2 py-0.5 rounded-md bg-emerald-700 text-[11px] text-white hover:bg-emerald-800 cursor-pointer"
                      >
                        Lunas
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={liveCost.totalBiaya}
                    step={1}
                    value={form.jumlahBayar ?? 0}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        jumlahBayar: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className={INPUT_CLS}
                  />
                  <p className="text-xs text-[#615F58] mt-1.5 tabular-nums">
                    Sisa tagihan:{" "}
                    <strong>
                      {formatRupiah(
                        Math.max(
                          0,
                          liveCost.totalBiaya - (form.jumlahBayar ?? 0)
                        )
                      )}
                    </strong>
                  </p>
                </div>
              </div>

              {/* Status & Tujuan / Catatan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Status Sewa
                  </label>
                  <select
                    value={form.status ?? "Booking"}
                    onChange={(e) =>
                      setForm({ ...form, status: e.target.value as SewaStatus })
                    }
                    className={INPUT_CLS}
                  >
                    <option value="Booking">Booking (Belum Jalan)</option>
                    <option value="Berjalan">Sedang Jalan</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Batal">Dibatalkan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Tujuan (opsional)
                  </label>
                  <input
                    type="text"
                    value={form.tujuan ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, tujuan: e.target.value })
                    }
                    placeholder="Misal: Sarangan / Solo"
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#373631] mb-1.5">
                  Catatan (opsional)
                </label>
                <input
                  type="text"
                  value={form.catatan ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, catatan: e.target.value })
                  }
                  placeholder="Misal: Jemput stasiun / titip KTP"
                  className={INPUT_CLS}
                />
              </div>

              {formError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="h-10 px-4 rounded-xl border border-[#D8D4CA] bg-white hover:bg-[#F7F6F2] text-sm font-medium text-[#373631] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy || !durasiValid || Boolean(liveConflictText)}
                  className="h-10 px-5 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
                >
                  {busy ? "Menyimpan..." : "Simpan Sewa"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* === MODAL CATAT PEMBAYARAN === */}
      {payModalItem && (
        <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
          <div className="w-full sm:max-w-sm bg-white rounded-t-2xl sm:rounded-2xl border border-[#E6E3DC] shadow-xl">
            <div className="px-5 py-4 border-b border-[#EEECE6] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1A1916]">
                Catat Pembayaran
              </h2>
              <button
                type="button"
                onClick={() => setPayModalItem(null)}
                aria-label="Tutup modal bayar"
                className="p-1.5 rounded-lg text-[#615F58] hover:bg-[#F7F6F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePayment} className="p-5 space-y-4">
              <div className="text-sm text-[#373631] space-y-1">
                <p className="font-semibold text-[#1A1916]">
                  {payModalItem.namaPenyewa}
                </p>
                <p className="text-xs text-[#615F58] tabular-nums">
                  Total: {formatRupiah(payModalItem.totalBiaya)} &middot; Sudah
                  masuk: {formatRupiah(payModalItem.jumlahBayar)}
                </p>
                <p className="text-sm font-semibold text-amber-800 tabular-nums">
                  Sisa tagihan:{" "}
                  {formatRupiah(
                    Math.max(
                      0,
                      payModalItem.totalBiaya - payModalItem.jumlahBayar
                    )
                  )}
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#373631] mb-1.5">
                  Nominal Bayar Masuk Sekarang (Rp)
                </label>
                <input
                  type="number"
                  min={1}
                  max={Math.max(
                    0,
                    payModalItem.totalBiaya - payModalItem.jumlahBayar
                  )}
                  step={1}
                  required
                  value={payAddAmount || ""}
                  onChange={(e) => setPayAddAmount(Number(e.target.value) || 0)}
                  className={INPUT_CLS}
                />
              </div>

              {payError && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {payError}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPayModalItem(null)}
                  className="h-10 px-4 rounded-xl border border-[#D8D4CA] bg-white text-sm text-[#373631] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy || payAddAmount <= 0}
                  className="h-10 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
                >
                  Simpan Bayar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* === MODAL NOTA WHATSAPP === */}
      {waModalItem && (
        <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#E6E3DC] shadow-xl">
            <div className="px-5 py-4 border-b border-[#EEECE6] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1A1916]">
                Nota WhatsApp
              </h2>
              <button
                type="button"
                onClick={() => setWaModalItem(null)}
                aria-label="Tutup nota"
                className="p-1.5 rounded-lg text-[#615F58] hover:bg-[#F7F6F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {(() => {
              const receiptText = buildWhatsAppReceiptText(
                waModalItem,
                armadaMap.get(waModalItem.armadaId)
              );
              const waUrl = buildWhatsAppUrl(waModalItem.noWa, receiptText);
              return (
                <div className="p-5 space-y-4">
                  <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed bg-[#F7F6F2] border border-[#E6E3DC] rounded-xl p-4 text-[#1A1916] max-h-72 overflow-y-auto">
                    {receiptText}
                  </pre>
                  <div className="flex flex-wrap justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const target = waModalItem;
                        setWaModalItem(null);
                        setInvoiceModalItem(target);
                      }}
                      className="h-10 px-3.5 rounded-xl border border-[#E5C687] bg-[#FEF8EC] hover:bg-[#FCEFCC] text-xs font-semibold text-[#8A4F00] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-4 h-4" />
                      Buka Invoice PDF
                    </button>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyWa(receiptText)}
                        className="h-10 px-3.5 rounded-xl border border-[#D8D4CA] bg-white hover:bg-[#F7F6F2] text-sm font-medium text-[#1A1916] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedWa ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-700" />
                            Tersalin
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4" />
                            Salin
                          </>
                        )}
                      </button>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-10 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-medium inline-flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-4 h-4" />
                        Kirim WA
                      </a>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* === MODAL INVOICE RESMI PDF === */}
      {invoiceModalItem && (
        <InvoicePreviewModal
          model={buildSewaInvoiceModel(
            invoiceModalItem,
            armadaMap.get(invoiceModalItem.armadaId),
            data.invoiceSettings
          )}
          onClose={() => setInvoiceModalItem(null)}
          onOpenSettings={onGoToSettings}
        />
      )}
    </div>
  );
}
