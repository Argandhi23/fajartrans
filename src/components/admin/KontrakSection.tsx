"use client";

import { useMemo, useState } from "react";
import {
  addMonthsToIsoDate,
  buildKontrakInvoiceModel,
  buildKontrakWhatsAppText,
  buildWhatsAppUrl,
  calculateDaysBetween,
  findActiveContractConflict,
  formatRupiah,
  formatTanggalId,
  getKontrakPaymentBreakdown,
  getTodayWib,
} from "@/lib/admin";
import type {
  KontrakInput,
  KontrakItem,
  KontrakStatus,
  RentalData,
} from "@/lib/admin";
import InvoicePreviewModal from "./InvoicePreviewModal";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Edit3,
  FileText,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
  XCircle,
} from "lucide-react";

interface KontrakSectionProps {
  data: RentalData;
  busy: boolean;
  onGoToArmada: () => void;
  onGoToSettings: () => void;
  onSaveKontrak: (
    input: KontrakInput
  ) => Promise<{ ok: boolean; error?: string }>;
  onUpdateStatus: (kontrakId: string, status: KontrakStatus) => void;
  onRecordPayment: (
    kontrakId: string,
    jumlahBayarBaru: number
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteKontrak: (kontrakId: string) => void;
}

type FilterKey = "SEMUA" | "Aktif" | "BELUM_LUNAS" | "Selesai" | "Batal";

const INPUT_CLS =
  "w-full h-10 rounded-xl border border-[#D8D4CA] bg-white px-3 text-sm text-[#1A1916] placeholder:text-[#9D9A90] focus:border-[#C27200] focus:outline-none";

function buildDefaultKontrakForm(data: RentalData): KontrakInput {
  const today = getTodayWib();
  const activeContractIds = new Set(
    (data.kontrak ?? [])
      .filter((k) => k.status === "Aktif")
      .map((k) => k.armadaId)
  );
  const preferred =
    data.armada.find(
      (a) => a.kondisi === "Siap" && !activeContractIds.has(a.id)
    ) ?? data.armada[0];

  return {
    armadaId: preferred?.id ?? "",
    namaPihak: "",
    alamatPihak: "",
    picNama: "",
    noWa: "",
    tanggalMulai: today,
    tanggalSelesai: addMonthsToIsoDate(today, 1),
    durasiBulan: 1,
    tarifBulanan: preferred ? preferred.tarifHarian * 20 : 5000000,
    jumlahBayar: 0,
    metodeBayar: "",
    status: "Aktif",
    catatan: "",
  };
}

export default function KontrakSection({
  data,
  busy,
  onGoToArmada,
  onGoToSettings,
  onSaveKontrak,
  onUpdateStatus,
  onRecordPayment,
  onDeleteKontrak,
}: KontrakSectionProps) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("SEMUA");

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<KontrakInput>(() =>
    buildDefaultKontrakForm(data)
  );
  const [formError, setFormError] = useState("");

  const [payModalItem, setPayModalItem] = useState<KontrakItem | null>(null);
  const [payAddAmount, setPayAddAmount] = useState<number>(0);
  const [payError, setPayError] = useState("");

  const [waModalItem, setWaModalItem] = useState<KontrakItem | null>(null);
  const [copiedWa, setCopiedWa] = useState(false);

  const [invoiceModalItem, setInvoiceModalItem] = useState<KontrakItem | null>(
    null
  );

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const todayIso = getTodayWib();
  const kontrakList = useMemo(() => data.kontrak ?? [], [data.kontrak]);

  const armadaMap = useMemo(
    () => new Map(data.armada.map((a) => [a.id, a])),
    [data.armada]
  );

  const counts = useMemo(() => {
    let aktif = 0;
    let selesai = 0;
    let batal = 0;
    let belumLunas = 0;
    for (const k of kontrakList) {
      if (k.status === "Aktif") aktif += 1;
      else if (k.status === "Selesai") selesai += 1;
      else if (k.status === "Batal") batal += 1;
      if (k.status !== "Batal" && getKontrakPaymentBreakdown(k).sisaTagihan > 0) {
        belumLunas += 1;
      }
    }
    return {
      all: kontrakList.length,
      aktif,
      selesai,
      batal,
      belumLunas,
    };
  }, [kontrakList]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...kontrakList]
      .sort((a, b) => {
        if (a.status === "Aktif" && b.status !== "Aktif") return -1;
        if (b.status === "Aktif" && a.status !== "Aktif") return 1;
        return b.tanggalMulai.localeCompare(a.tanggalMulai);
      })
      .filter((k) => {
        const pay = getKontrakPaymentBreakdown(k);
        if (filter === "BELUM_LUNAS") {
          if (k.status === "Batal" || pay.sisaTagihan <= 0) return false;
        } else if (filter !== "SEMUA" && k.status !== filter) {
          return false;
        }
        if (!q) return true;
        const arm = armadaMap.get(k.armadaId);
        const hay = [
          k.id,
          k.namaPihak,
          k.picNama,
          k.noWa,
          arm?.nama ?? "",
          arm?.platNomor ?? "",
          k.catatan,
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(q);
      });
  }, [kontrakList, filter, search, armadaMap]);

  const openCreateModal = () => {
    if (data.armada.length === 0) {
      onGoToArmada();
      return;
    }
    setEditingId(undefined);
    setForm(buildDefaultKontrakForm(data));
    setFormError("");
    setFormOpen(true);
  };

  const openEditModal = (item: KontrakItem) => {
    setEditingId(item.id);
    setForm({
      id: item.id,
      armadaId: item.armadaId,
      namaPihak: item.namaPihak,
      alamatPihak: item.alamatPihak,
      picNama: item.picNama,
      noWa: item.noWa,
      tanggalMulai: item.tanggalMulai,
      tanggalSelesai: item.tanggalSelesai,
      durasiBulan: item.durasiBulan,
      tarifBulanan: item.tarifBulanan,
      jumlahBayar: item.jumlahBayar,
      metodeBayar: item.metodeBayar,
      status: item.status,
      catatan: item.catatan,
    });
    setFormError("");
    setFormOpen(true);
  };

  const totalNilaiLive =
    Math.max(1, Math.round(form.durasiBulan || 1)) *
    Math.max(0, Math.round(form.tarifBulanan || 0));

  const liveConflict = useMemo(() => {
    if (!form.armadaId || (form.status && form.status !== "Aktif")) return null;
    const otherContract = findActiveContractConflict(
      kontrakList,
      form.armadaId,
      form.tanggalMulai,
      form.tanggalSelesai,
      editingId
    );
    if (otherContract) {
      return `Unit ini sudah terikat kontrak aktif dengan ${otherContract.namaPihak} (${formatTanggalId(otherContract.tanggalMulai)} – ${formatTanggalId(otherContract.tanggalSelesai)}).`;
    }
    const activeSewa = data.sewa.find(
      (s) =>
        s.armadaId === form.armadaId &&
        (s.status === "Booking" || s.status === "Berjalan") &&
        s.tanggalMulai <= form.tanggalSelesai &&
        form.tanggalMulai <= s.tanggalSelesai
    );
    if (activeSewa) {
      return `Unit ini masih memiliki sewa harian aktif atas nama ${activeSewa.namaPenyewa} (${formatTanggalId(activeSewa.tanggalMulai)} – ${formatTanggalId(activeSewa.tanggalSelesai)}).`;
    }
    return null;
  }, [
    form.armadaId,
    form.status,
    form.tanggalMulai,
    form.tanggalSelesai,
    kontrakList,
    data.sewa,
    editingId,
  ]);

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const res = await onSaveKontrak({ ...form, id: editingId });
    if (!res.ok) {
      setFormError(res.error ?? "Gagal menyimpan kontrak.");
      return;
    }
    setFormOpen(false);
  };

  const openPayModal = (item: KontrakItem) => {
    const pay = getKontrakPaymentBreakdown(item);
    setPayModalItem(item);
    setPayAddAmount(Math.min(item.tarifBulanan, pay.sisaTagihan));
    setPayError("");
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalItem) return;
    setPayError("");
    const nextPaid = Math.max(
      0,
      Math.min(payModalItem.totalNilai, payModalItem.jumlahBayar + payAddAmount)
    );
    const res = await onRecordPayment(payModalItem.id, nextPaid);
    if (!res.ok) {
      setPayError(res.error ?? "Gagal mencatat pembayaran kontrak.");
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
      // Abaikan jika clipboard tidak tersedia
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1A1916] tracking-tight">
            Unit Kontrak
          </h1>
          <p className="text-sm text-[#615F58] mt-0.5">
            {counts.aktif} unit kontrak aktif &middot; {counts.belumLunas} belum
            lunas &middot; {counts.all} total catatan
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="self-start sm:self-auto h-10 px-4 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#F0A500]" />
          Catat Kontrak
        </button>
      </div>

      <div className="no-print space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#7A786F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari instansi/pihak kontrak, PIC, mobil, atau plat nomor..."
            className="w-full h-11 rounded-xl border border-[#E6E3DC] bg-white pl-10 pr-4 text-sm text-[#1A1916] placeholder:text-[#9D9A90] focus:border-[#C27200] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "SEMUA" as const, label: `Semua (${counts.all})` },
            { id: "Aktif" as const, label: `Aktif (${counts.aktif})` },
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

      <div className="no-print">
        {data.armada.length === 0 ? (
          <div className="bg-white rounded-2xl border border-[#E6E3DC] p-8 text-center">
            <FileText className="w-8 h-8 text-[#9D9A90] mx-auto" />
            <h2 className="text-base font-semibold text-[#1A1916] mt-3">
              Tambahkan mobil dulu sebelum mencatat kontrak
            </h2>
            <p className="text-sm text-[#615F58] mt-1">
              Masukkan unit kendaraan di menu Armada terlebih dahulu, lalu catat
              unit mana saja yang masuk kontrak.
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
            <FileText className="w-8 h-8 text-[#9D9A90] mx-auto" />
            <h2 className="text-base font-semibold text-[#1A1916] mt-3">
              {kontrakList.length === 0
                ? "Belum ada unit masuk kontrak"
                : "Tidak ada kontrak yang cocok dengan filter"}
            </h2>
            <p className="text-sm text-[#615F58] mt-1 max-w-md mx-auto">
              {kontrakList.length === 0
                ? "Catat unit yang disewa kontrak bulanan / instansi. Unit berkontrak aktif otomatis ditandai Kontrak di daftar Armada."
                : "Coba ubah kata kunci pencarian atau pilih filter Semua."}
            </p>
            {kontrakList.length === 0 && (
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 h-10 px-4 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-[#F0A500]" />
                Catat Kontrak Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredList.map((item) => {
              const arm = armadaMap.get(item.armadaId);
              const pay = getKontrakPaymentBreakdown(item);
              const sisaHari = calculateDaysBetween(
                todayIso,
                item.tanggalSelesai
              );
              const hampirHabis =
                item.status === "Aktif" &&
                Number.isFinite(sisaHari) &&
                sisaHari <= 14;

              const statusBadge =
                item.status === "Aktif"
                  ? "bg-violet-50 text-violet-700"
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
                          {item.namaPihak}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${statusBadge}`}
                        >
                          {item.status === "Aktif"
                            ? "Kontrak Aktif"
                            : item.status}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${payBadge}`}
                        >
                          {pay.status === "DP" ? "Sebagian" : pay.status}
                        </span>
                        {hampirHabis && (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-700">
                            {sisaHari < 0
                              ? "Lewat jatuh tempo"
                              : sisaHari === 0
                                ? "Habis hari ini"
                                : `Sisa ${sisaHari} hari`}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#615F58]">
                        {arm?.nama ?? "Mobil"}
                        {arm?.platNomor ? ` (${arm.platNomor})` : ""} &middot;{" "}
                        {item.id}
                        {item.picNama ? ` · PIC: ${item.picNama}` : ""}
                        {item.noWa ? ` · ${item.noWa}` : ""}
                      </p>
                    </div>

                    <div className="sm:text-right shrink-0">
                      <p className="text-base font-semibold text-[#1A1916] tabular-nums">
                        {formatRupiah(item.totalNilai)}
                      </p>
                      <p className="text-xs text-[#615F58] tabular-nums">
                        {formatRupiah(item.tarifBulanan)} / bln &times;{" "}
                        {item.durasiBulan} bln
                      </p>
                      {item.status !== "Batal" && pay.sisaTagihan > 0 ? (
                        <p className="text-xs text-amber-700 tabular-nums mt-0.5">
                          Masuk {formatRupiah(pay.uangMasuk)} &middot; Sisa{" "}
                          <strong>{formatRupiah(pay.sisaTagihan)}</strong>
                        </p>
                      ) : item.status !== "Batal" ? (
                        <p className="text-xs text-emerald-700 mt-0.5">
                          Sudah lunas
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#373631]">
                    <span>
                      <strong>Periode:</strong>{" "}
                      {formatTanggalId(item.tanggalMulai)} –{" "}
                      {formatTanggalId(item.tanggalSelesai)} ({item.durasiBulan}{" "}
                      bulan)
                    </span>
                    {item.catatan && (
                      <span className="text-[#615F58]">
                        <strong>Catatan:</strong> {item.catatan}
                      </span>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#EEECE6] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {item.status === "Aktif" && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onUpdateStatus(item.id, "Selesai")}
                          className="h-8 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Selesai Kontrak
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

                      {item.status === "Aktif" && (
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
                              onDeleteKontrak(item.id);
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
                          aria-label={`Hapus kontrak ${item.namaPihak}`}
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

      {/* === MODAL FORM CATAT / EDIT KONTRAK === */}
      {formOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
          <div className="w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl border border-[#E6E3DC] shadow-xl max-h-[92vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-5 py-4 border-b border-[#EEECE6] flex items-center justify-between z-10">
              <h2 className="text-base font-semibold text-[#1A1916]">
                {editingId
                  ? `Edit Kontrak (${editingId})`
                  : "Catat Unit Kontrak"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Tutup form kontrak"
                className="p-1.5 rounded-lg text-[#615F58] hover:bg-[#F7F6F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#373631] mb-1.5">
                  Nama Instansi / Pihak Kontrak *
                </label>
                <input
                  type="text"
                  required
                  value={form.namaPihak}
                  onChange={(e) =>
                    setForm({ ...form, namaPihak: e.target.value })
                  }
                  placeholder="Contoh: PT Karya Mandiri / Dinas / Pak Andi"
                  className={INPUT_CLS}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#373631] mb-1.5">
                  Alamat Instansi (untuk Invoice resmi)
                </label>
                <input
                  type="text"
                  value={form.alamatPihak ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, alamatPihak: e.target.value })
                  }
                  placeholder="Jl. Pahlawan No. 12, Madiun"
                  className={INPUT_CLS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Nama PIC (opsional)
                  </label>
                  <input
                    type="text"
                    value={form.picNama ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, picNama: e.target.value })
                    }
                    placeholder="Penanggung jawab"
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    No. WhatsApp (opsional)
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

              <div>
                <label className="block text-xs font-medium text-[#373631] mb-1.5">
                  Unit Mobil *
                </label>
                <select
                  required
                  value={form.armadaId}
                  onChange={(e) =>
                    setForm({ ...form, armadaId: e.target.value })
                  }
                  className={INPUT_CLS}
                >
                  {data.armada.map((a) => {
                    const isContracted = kontrakList.some(
                      (k) =>
                        k.armadaId === a.id &&
                        k.status === "Aktif" &&
                        k.id !== editingId
                    );
                    return (
                      <option key={a.id} value={a.id}>
                        {a.nama}
                        {a.warna ? ` · ${a.warna}` : ""}
                        {a.platNomor ? ` (${a.platNomor})` : ""}
                        {isContracted ? " [Sudah Kontrak]" : ""}
                        {a.kondisi === "Servis" ? " [Servis]" : ""}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#373631] mb-1.5">
                      Mulai Kontrak *
                    </label>
                    <input
                      type="date"
                      required
                      value={form.tanggalMulai}
                      onChange={(e) => {
                        const start = e.target.value;
                        setForm({
                          ...form,
                          tanggalMulai: start,
                          tanggalSelesai: addMonthsToIsoDate(
                            start,
                            Math.max(1, form.durasiBulan || 1)
                          ),
                        });
                      }}
                      className={INPUT_CLS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#373631] mb-1.5">
                      Berakhir Kontrak *
                    </label>
                    <input
                      type="date"
                      required
                      value={form.tanggalSelesai}
                      onChange={(e) =>
                        setForm({ ...form, tanggalSelesai: e.target.value })
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[#7A786F] mr-1">
                    Durasi cepat:
                  </span>
                  {[1, 3, 6, 12].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          durasiBulan: m,
                          tanggalSelesai: addMonthsToIsoDate(
                            form.tanggalMulai,
                            m
                          ),
                        })
                      }
                      className={`h-7 px-2.5 rounded-lg text-xs border cursor-pointer ${
                        form.durasiBulan === m
                          ? "bg-[#1A1916] text-white border-[#1A1916]"
                          : "bg-white text-[#615F58] border-[#E6E3DC] hover:border-[#1A1916]"
                      }`}
                    >
                      {m} bulan
                    </button>
                  ))}
                </div>
              </div>

              {liveConflict && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{liveConflict}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Durasi (Bulan) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    step={1}
                    required
                    value={form.durasiBulan || ""}
                    onChange={(e) => {
                      const nextBulan = Math.max(
                        1,
                        Math.min(60, Number(e.target.value) || 1)
                      );
                      setForm({
                        ...form,
                        durasiBulan: nextBulan,
                        tanggalSelesai: addMonthsToIsoDate(
                          form.tanggalMulai,
                          nextBulan
                        ),
                      });
                    }}
                    className={INPUT_CLS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Harga Kontrak / Bulan (Rp) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={form.tarifBulanan || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tarifBulanan: Number(e.target.value) || 0,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div className="rounded-xl bg-[#F7F6F2] border border-[#E6E3DC] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#615F58]">
                    Total Nilai Kontrak ({form.durasiBulan || 1} bulan)
                  </span>
                  <span className="text-lg font-semibold text-[#1A1916] tabular-nums">
                    {formatRupiah(totalNilaiLive)}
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
                            jumlahBayar: Math.min(
                              totalNilaiLive,
                              Math.max(0, form.tarifBulanan || 0)
                            ),
                          })
                        }
                        className="px-2 py-0.5 rounded-md bg-white border border-[#D8D4CA] text-[11px] text-[#373631] hover:bg-neutral-50 cursor-pointer"
                      >
                        1 Bulan
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({ ...form, jumlahBayar: totalNilaiLive })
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
                    max={totalNilaiLive}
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
                        Math.max(0, totalNilaiLive - (form.jumlahBayar ?? 0))
                      )}
                    </strong>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Status Kontrak
                  </label>
                  <select
                    value={form.status ?? "Aktif"}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as KontrakStatus,
                      })
                    }
                    className={INPUT_CLS}
                  >
                    <option value="Aktif">Kontrak Aktif</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Batal">Dibatalkan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Metode Pembayaran
                  </label>
                  <input
                    type="text"
                    value={form.metodeBayar ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, metodeBayar: e.target.value })
                    }
                    placeholder="Transfer Bank / Tunai"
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
                  placeholder="Misal: Bayar tiap tanggal 5"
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
                  disabled={busy || Boolean(liveConflict)}
                  className="h-10 px-5 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
                >
                  {busy ? "Menyimpan..." : "Simpan Kontrak"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* === MODAL BAYAR KONTRAK === */}
      {payModalItem && (
        <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
          <div className="w-full sm:max-w-sm bg-white rounded-t-2xl sm:rounded-2xl border border-[#E6E3DC] shadow-xl">
            <div className="px-5 py-4 border-b border-[#EEECE6] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1A1916]">
                Catat Bayar Kontrak
              </h2>
              <button
                type="button"
                onClick={() => setPayModalItem(null)}
                aria-label="Tutup modal bayar kontrak"
                className="p-1.5 rounded-lg text-[#615F58] hover:bg-[#F7F6F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSavePayment} className="p-5 space-y-4">
              {(() => {
                const sisa = Math.max(
                  0,
                  payModalItem.totalNilai - payModalItem.jumlahBayar
                );
                const oneMonth = Math.min(payModalItem.tarifBulanan, sisa);
                return (
                  <>
                    <div className="text-sm text-[#373631] space-y-1">
                      <p className="font-semibold text-[#1A1916]">
                        {payModalItem.namaPihak}
                      </p>
                      <p className="text-xs text-[#615F58] tabular-nums">
                        Total: {formatRupiah(payModalItem.totalNilai)} &middot;
                        Masuk: {formatRupiah(payModalItem.jumlahBayar)}
                      </p>
                      <p className="text-sm font-semibold text-amber-800 tabular-nums">
                        Sisa tagihan: {formatRupiah(sisa)}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPayAddAmount(oneMonth)}
                        className="px-2.5 py-1 rounded-lg bg-[#F7F6F2] border border-[#D8D4CA] text-xs font-medium text-[#1A1916] hover:bg-neutral-100 cursor-pointer"
                      >
                        +1 Bulan ({formatRupiah(oneMonth)})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPayAddAmount(sisa)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        Lunasi Sisa ({formatRupiah(sisa)})
                      </button>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#373631] mb-1.5">
                        Nominal Bayar Masuk Sekarang (Rp)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={sisa}
                        step={1}
                        required
                        value={payAddAmount || ""}
                        onChange={(e) =>
                          setPayAddAmount(Number(e.target.value) || 0)
                        }
                        className={INPUT_CLS}
                      />
                    </div>
                  </>
                );
              })()}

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

      {/* === MODAL NOTA WA KONTRAK === */}
      {waModalItem && (
        <div className="no-print fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#E6E3DC] shadow-xl">
            <div className="px-5 py-4 border-b border-[#EEECE6] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1A1916]">
                Nota Kontrak WhatsApp
              </h2>
              <button
                type="button"
                onClick={() => setWaModalItem(null)}
                aria-label="Tutup nota kontrak"
                className="p-1.5 rounded-lg text-[#615F58] hover:bg-[#F7F6F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {(() => {
              const receiptText = buildKontrakWhatsAppText(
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

      {/* === MODAL INVOICE RESMI PDF KONTRAK === */}
      {invoiceModalItem && (
        <InvoicePreviewModal
          model={buildKontrakInvoiceModel(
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
