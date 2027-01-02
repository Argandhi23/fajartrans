"use client";

import { useState } from "react";
import Image from "next/image";
import {
  formatRupiah,
  formatTanggalId,
  getArmadaLiveStatuses,
  getTodayWib,
} from "@/lib/admin";
import {
  resolveColorSwatch,
  resolveVehiclePhoto,
  VEHICLE_COLOR_OPTIONS,
} from "@/lib/vehicle-photo";
import type {
  ArmadaInput,
  ArmadaItem,
  ArmadaKategori,
  ArmadaKondisi,
  RentalData,
  TipeSewa,
} from "@/lib/admin";
import {
  Car,
  CheckCircle2,
  Download,
  Edit3,
  EyeOff,
  Globe,
  Plus,
  Trash2,
  Wrench,
  X,
} from "lucide-react";

interface ArmadaSectionProps {
  data: RentalData;
  busy: boolean;
  onSaveArmada: (input: ArmadaInput) => Promise<{ ok: boolean; error?: string }>;
  onToggleKondisi: (armadaId: string, kondisi: ArmadaKondisi) => void;
  onDeleteArmada: (armadaId: string) => void;
  onImportCatalog: () => void;
}

const KATEGORI_LIST: ArmadaKategori[] = ["City Car", "MPV", "Minibus"];
const TIPE_LIST: TipeSewa[] = ["Lepas Kunci", "Dengan Supir"];

const INPUT_CLS =
  "w-full h-10 rounded-xl border border-[#D8D4CA] bg-white px-3 text-sm text-[#1A1916] placeholder:text-[#9D9A90] focus:border-[#C27200] focus:outline-none";

function createEmptyForm(): ArmadaInput {
  return {
    nama: "",
    platNomor: "",
    warna: "Putih",
    kategori: "MPV",
    tipeDefault: "Lepas Kunci",
    tarifHarian: 350000,
    kondisi: "Siap",
    catatan: "",
  };
}

export default function ArmadaSection({
  data,
  busy,
  onSaveArmada,
  onToggleKondisi,
  onDeleteArmada,
  onImportCatalog,
}: ArmadaSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [form, setForm] = useState<ArmadaInput>(createEmptyForm);
  const [formError, setFormError] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const liveList = getArmadaLiveStatuses(data, getTodayWib());
  const readyCount = liveList.filter((x) => x.statusTampil === "Siap").length;
  const activeCount = liveList.filter(
    (x) => x.statusTampil === "Dipakai"
  ).length;
  const kontrakCount = liveList.filter(
    (x) => x.statusTampil === "Kontrak"
  ).length;
  const serviceCount = liveList.filter(
    (x) => x.statusTampil === "Servis"
  ).length;

  const openAdd = () => {
    setEditingId(undefined);
    setForm(createEmptyForm());
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (item: ArmadaItem) => {
    setEditingId(item.id);
    setForm({
      id: item.id,
      nama: item.nama,
      platNomor: item.platNomor,
      warna: item.warna,
      kategori: item.kategori,
      tipeDefault: item.tipeDefault,
      tarifHarian: item.tarifHarian,
      kondisi: item.kondisi,
      catatan: item.catatan,
    });
    setFormError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    const res = await onSaveArmada({ ...form, id: editingId });
    if (!res.ok) {
      setFormError(res.error ?? "Gagal menyimpan data mobil.");
      return;
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1A1916] tracking-tight">
            Daftar Armada
          </h1>
          <p className="text-sm text-[#615F58] mt-0.5">
            {data.armada.length} mobil &middot; {readyCount} siap &middot;{" "}
            {activeCount} dipakai &middot; {kontrakCount} kontrak &middot;{" "}
            {serviceCount} servis &middot; Sinkron otomatis ke katalog website
            (plat nomor tetap privat)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAdd}
            className="h-10 px-4 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#F0A500]" />
            Tambah Mobil
          </button>
        </div>
      </div>

      {liveList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E6E3DC] p-8 text-center">
          <Car className="w-8 h-8 text-[#9D9A90] mx-auto" />
          <h2 className="text-base font-semibold text-[#1A1916] mt-3">
            Belum ada mobil terdaftar
          </h2>
          <p className="text-sm text-[#615F58] mt-1 max-w-md mx-auto">
            Tambahkan mobil satu per satu dengan plat nomor asli, atau isi cepat
            dari katalog armada resmi Fajar Trans lalu lengkapi plat nomornya
            nanti.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={openAdd}
              className="h-10 px-4 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#F0A500]" />
              Tambah Mobil
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onImportCatalog}
              className="h-10 px-4 rounded-xl border border-[#D8D4CA] bg-white hover:bg-[#F7F6F2] text-sm font-medium text-[#1A1916] inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#C27200]" />
              Impor Katalog Resmi
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {liveList.map((entry) => {
            const {
              armada,
              statusTampil,
              sewaAktif,
              kontrakAktif,
              bookingTerdekat,
            } = entry;
            const statusClass =
              statusTampil === "Siap"
                ? "bg-emerald-50 text-emerald-700"
                : statusTampil === "Dipakai"
                  ? "bg-sky-50 text-sky-700"
                  : statusTampil === "Kontrak"
                    ? "bg-violet-50 text-violet-700"
                    : "bg-red-50 text-red-700";

            return (
              <div
                key={armada.id}
                className="bg-white rounded-2xl border border-[#E6E3DC] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-16 h-12 rounded-xl bg-[#F7F6F2] border border-[#EEECE6] shrink-0 overflow-hidden">
                        <Image
                          src={resolveVehiclePhoto(armada.nama, armada.warna)}
                          alt={
                            armada.warna
                              ? `${armada.nama} warna ${armada.warna}`
                              : armada.nama
                          }
                          fill
                          sizes="64px"
                          className="object-contain p-1"
                        />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-[#1A1916] truncate">
                          {armada.nama}
                        </h3>
                        <p className="text-xs text-[#615F58] mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span>{armada.platNomor || "Plat belum diisi"}</span>
                          {armada.warna ? (
                            <>
                              <span>&middot;</span>
                              <span className="inline-flex items-center gap-1 font-medium text-[#1A1916]">
                                <span
                                  aria-hidden="true"
                                  className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                                  style={{
                                    backgroundColor: resolveColorSwatch(
                                      armada.warna
                                    ),
                                  }}
                                />
                                {armada.warna}
                              </span>
                            </>
                          ) : null}
                          <span>&middot;</span>
                          <span>{armada.kategori}</span>
                          <span>&middot;</span>
                          <span>{armada.tipeDefault}</span>
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${statusClass}`}
                      >
                        {statusTampil}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                          armada.kondisi === "Siap"
                            ? "text-emerald-700"
                            : "text-[#7A786F]"
                        }`}
                      >
                        {armada.kondisi === "Siap" ? (
                          <>
                            <Globe className="w-2.5 h-2.5" />
                            Tampil di Web
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-2.5 h-2.5" />
                            Tersembunyi
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-baseline justify-between pt-1">
                    <p className="text-lg font-semibold text-[#1A1916] tabular-nums">
                      {formatRupiah(armada.tarifHarian)}
                      <span className="text-xs font-normal text-[#7A786F]">
                        {" "}
                        / hari
                      </span>
                    </p>
                    <p className="text-xs text-[#7A786F] tabular-nums">
                      {entry.jumlahTrip} sewa &middot; {entry.totalHariSewa}{" "}
                      hari
                    </p>
                  </div>

                  {kontrakAktif && (
                    <div className="rounded-xl bg-violet-50/70 border border-violet-100 px-3 py-2 text-xs text-violet-900">
                      Kontrak <strong>{kontrakAktif.namaPihak}</strong> s.d.{" "}
                      {formatTanggalId(kontrakAktif.tanggalSelesai)}
                    </div>
                  )}

                  {!kontrakAktif && sewaAktif && (
                    <div className="rounded-xl bg-sky-50/70 border border-sky-100 px-3 py-2 text-xs text-sky-900">
                      Dipakai <strong>{sewaAktif.namaPenyewa}</strong> s.d.{" "}
                      {formatTanggalId(sewaAktif.tanggalSelesai)} (
                      {sewaAktif.jamSelesai})
                    </div>
                  )}

                  {!kontrakAktif && !sewaAktif && bookingTerdekat && (
                    <div className="rounded-xl bg-amber-50/70 border border-amber-100 px-3 py-2 text-xs text-amber-900">
                      Booking berikutnya:{" "}
                      <strong>{bookingTerdekat.namaPenyewa}</strong> (
                      {formatTanggalId(bookingTerdekat.tanggalMulai)}{" "}
                      {bookingTerdekat.jamMulai})
                    </div>
                  )}

                  {armada.catatan && (
                    <p className="text-xs text-[#615F58]">{armada.catatan}</p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EEECE6] flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={
                      busy ||
                      statusTampil === "Dipakai" ||
                      statusTampil === "Kontrak"
                    }
                    onClick={() =>
                      onToggleKondisi(
                        armada.id,
                        armada.kondisi === "Siap" ? "Servis" : "Siap"
                      )
                    }
                    className="h-8 px-3 rounded-lg border border-[#D8D4CA] bg-white hover:bg-[#F7F6F2] text-xs font-medium text-[#1A1916] inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                  >
                    {armada.kondisi === "Siap" ? (
                      <>
                        <Wrench className="w-3.5 h-3.5 text-[#615F58]" />
                        Tandai Servis
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                        Tandai Siap
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(armada)}
                      className="h-8 px-3 rounded-lg text-xs font-medium text-[#615F58] hover:text-[#1A1916] hover:bg-[#F7F6F2] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>

                    {confirmDeleteId === armada.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            onDeleteArmada(armada.id);
                            setConfirmDeleteId(null);
                          }}
                          className="h-8 px-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium cursor-pointer"
                        >
                          Yakin Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 px-2 rounded-lg text-xs text-[#615F58] hover:bg-[#F7F6F2] cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(armada.id)}
                        aria-label={`Hapus ${armada.nama}`}
                        className="h-8 px-2.5 rounded-lg text-xs text-[#615F58] hover:text-red-700 hover:bg-red-50 inline-flex items-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#E6E3DC] shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-[#EEECE6] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#1A1916]">
                {editingId ? "Edit Mobil" : "Tambah Mobil"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup form mobil"
                className="p-1.5 rounded-lg text-[#615F58] hover:bg-[#F7F6F2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="flex items-center gap-3 rounded-xl bg-[#F7F6F2] border border-[#EEECE6] p-2.5">
                <div className="relative w-20 h-13 rounded-lg bg-white border border-[#E6E3DC] shrink-0 overflow-hidden">
                  <Image
                    src={resolveVehiclePhoto(form.nama, form.warna)}
                    alt={form.nama || "Pratinjau mobil"}
                    fill
                    sizes="80px"
                    className="object-contain p-1"
                  />
                </div>
                <div className="min-w-0 text-xs text-[#615F58]">
                  <p className="font-semibold text-[#1A1916] truncate">
                    {form.nama || "Pratinjau Katalog"}
                  </p>
                  <p className="mt-0.5">
                    Foto katalog otomatis menyesuaikan nama model &amp; warna
                    unit.
                  </p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#373631] mb-1.5">
                  Nama Mobil *
                </label>
                <input
                  type="text"
                  required
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  placeholder="Contoh: Avanza Veloz FC MT / Innova Reborn AT"
                  className={INPUT_CLS}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#373631] mb-1.5">
                  Warna Unit
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {VEHICLE_COLOR_OPTIONS.map((opt) => {
                    const selected =
                      (form.warna ?? "").trim().toLowerCase() ===
                      opt.name.toLowerCase();
                    return (
                      <button
                        key={opt.name}
                        type="button"
                        onClick={() => setForm({ ...form, warna: opt.name })}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                          selected
                            ? "border-[#1A1916] bg-[#1A1916] text-white"
                            : "border-[#D8D4CA] bg-white text-[#373631] hover:bg-[#F7F6F2]"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`w-2.5 h-2.5 rounded-full border ${
                            selected ? "border-white/45" : "border-black/20"
                          }`}
                          style={{ backgroundColor: opt.swatch }}
                        />
                        {opt.name}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  maxLength={40}
                  value={form.warna ?? ""}
                  onChange={(e) => setForm({ ...form, warna: e.target.value })}
                  placeholder="Putih, Hitam, Merah, Lemon, Kuning, Silver..."
                  className={INPUT_CLS}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Plat Nomor
                  </label>
                  <input
                    type="text"
                    value={form.platNomor ?? ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        platNomor: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="AE 1234 XX"
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Tarif per Hari (Rp) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={form.tarifHarian || ""}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tarifHarian: Number(e.target.value) || 0,
                      })
                    }
                    className={INPUT_CLS}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Kategori
                  </label>
                  <select
                    value={form.kategori}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        kategori: e.target.value as ArmadaKategori,
                      })
                    }
                    className={INPUT_CLS}
                  >
                    {KATEGORI_LIST.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#373631] mb-1.5">
                    Paket Utama
                  </label>
                  <select
                    value={form.tipeDefault}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        tipeDefault: e.target.value as TipeSewa,
                      })
                    }
                    className={INPUT_CLS}
                  >
                    {TIPE_LIST.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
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
                  placeholder="Misal: Matic, warna hitam, servis rutin tiap bulan"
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
                  onClick={() => setModalOpen(false)}
                  className="h-10 px-4 rounded-xl border border-[#D8D4CA] bg-white hover:bg-[#F7F6F2] text-sm font-medium text-[#373631] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-10 px-5 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
                >
                  {busy ? "Menyimpan..." : "Simpan Mobil"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
