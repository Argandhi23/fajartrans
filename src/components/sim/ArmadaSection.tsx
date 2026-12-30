"use client";

import { useState } from "react";
import {
  formatRupiah,
  formatTanggalId,
  getArmadaLiveStatuses,
  getTodayWib,
} from "@/lib/sim";
import type {
  ArmadaInput,
  ArmadaItem,
  ArmadaKategori,
  ArmadaKondisi,
  RentalData,
  TipeSewa,
} from "@/lib/sim";
import {
  Car,
  CheckCircle2,
  Download,
  Edit3,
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
  "w-full h-10 rounded-xl border border-[#D6D9D3] bg-white px-3 text-sm text-[#181A17] placeholder:text-[#9AA096] focus:border-[#181A17] focus:outline-none";

function createEmptyForm(): ArmadaInput {
  return {
    nama: "",
    platNomor: "",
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#181A17] tracking-tight">
            Daftar Armada
          </h1>
          <p className="text-sm text-[#5C615A] mt-0.5">
            {data.armada.length} mobil &middot; {readyCount} siap &middot;{" "}
            {activeCount} dipakai &middot; {kontrakCount} kontrak &middot;{" "}
            {serviceCount} servis
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.armada.length < 11 && (
            <button
              type="button"
              disabled={busy}
              onClick={onImportCatalog}
              className="h-10 px-3.5 rounded-xl border border-[#D6D9D3] bg-white hover:bg-[#F6F7F5] text-sm font-medium text-[#181A17] inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#C97A00]" />
              Impor Katalog
            </button>
          )}
          <button
            type="button"
            onClick={openAdd}
            className="h-10 px-4 rounded-xl bg-[#181A17] hover:bg-[#2C2F2A] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Mobil
          </button>
        </div>
      </div>

      {/* Empty state */}
      {liveList.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E5E7E3] p-8 text-center">
          <Car className="w-8 h-8 text-[#9AA096] mx-auto" />
          <h2 className="text-base font-semibold text-[#181A17] mt-3">
            Belum ada mobil terdaftar
          </h2>
          <p className="text-sm text-[#5C615A] mt-1 max-w-md mx-auto">
            Tambahkan mobil satu per satu dengan plat nomor asli, atau isi cepat
            dari 11 model katalog website Fajar Trans lalu lengkapi plat
            nomornya nanti.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={openAdd}
              className="h-10 px-4 rounded-xl bg-[#181A17] hover:bg-[#2C2F2A] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Mobil
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onImportCatalog}
              className="h-10 px-4 rounded-xl border border-[#D6D9D3] bg-white hover:bg-[#F6F7F5] text-sm font-medium text-[#181A17] inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#C97A00]" />
              Impor Katalog (11 Mobil)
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
                className="bg-white rounded-2xl border border-[#E5E7E3] p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-[#181A17] truncate">
                        {armada.nama}
                      </h3>
                      <p className="text-xs text-[#5C615A] mt-0.5">
                        {armada.platNomor || "Plat nomor belum diisi"} &middot;{" "}
                        {armada.kategori} &middot; {armada.tipeDefault}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-medium ${statusClass}`}
                    >
                      {statusTampil}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between pt-1">
                    <p className="text-lg font-semibold text-[#181A17] tabular-nums">
                      {formatRupiah(armada.tarifHarian)}
                      <span className="text-xs font-normal text-[#6B7068]">
                        {" "}
                        / hari
                      </span>
                    </p>
                    <p className="text-xs text-[#6B7068] tabular-nums">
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
                    <p className="text-xs text-[#5C615A]">{armada.catatan}</p>
                  )}
                </div>

                {/* Tombol aksi */}
                <div className="pt-3 border-t border-[#ECEEE9] flex flex-wrap items-center justify-between gap-2">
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
                    className="h-8 px-3 rounded-lg border border-[#D6D9D3] bg-white hover:bg-[#F6F7F5] text-xs font-medium text-[#181A17] inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
                  >
                    {armada.kondisi === "Siap" ? (
                      <>
                        <Wrench className="w-3.5 h-3.5 text-[#5C615A]" />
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
                      className="h-8 px-3 rounded-lg text-xs font-medium text-[#5C615A] hover:text-[#181A17] hover:bg-[#F6F7F5] inline-flex items-center gap-1 cursor-pointer"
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
                          className="h-8 px-2 rounded-lg text-xs text-[#5C615A] hover:bg-[#F6F7F5] cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(armada.id)}
                        aria-label={`Hapus ${armada.nama}`}
                        className="h-8 px-2.5 rounded-lg text-xs text-[#5C615A] hover:text-red-700 hover:bg-red-50 inline-flex items-center cursor-pointer"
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

      {/* Modal Tambah / Edit Mobil */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4">
          <div className="w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl border border-[#E5E7E3] shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-[#ECEEE9] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#181A17]">
                {editingId ? "Edit Mobil" : "Tambah Mobil"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup form mobil"
                className="p-1.5 rounded-lg text-[#5C615A] hover:bg-[#F6F7F5] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#373B35] mb-1.5">
                  Nama Mobil *
                </label>
                <input
                  type="text"
                  required
                  value={form.nama}
                  onChange={(e) => setForm({ ...form, nama: e.target.value })}
                  placeholder="Contoh: All New Avanza"
                  className={INPUT_CLS}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#373B35] mb-1.5">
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
                    placeholder="AE 1234 AB"
                    className={INPUT_CLS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#373B35] mb-1.5">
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
                  <label className="block text-xs font-medium text-[#373B35] mb-1.5">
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
                  <label className="block text-xs font-medium text-[#373B35] mb-1.5">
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
                <label className="block text-xs font-medium text-[#373B35] mb-1.5">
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
                  className="h-10 px-4 rounded-xl border border-[#D6D9D3] bg-white hover:bg-[#F6F7F5] text-sm font-medium text-[#373B35] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="h-10 px-5 rounded-xl bg-[#181A17] hover:bg-[#2C2F2A] text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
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
