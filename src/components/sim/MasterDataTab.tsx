"use client";

import { useState } from "react";
import {
  deleteArmada,
  deletePelanggan,
  formatRupiahSim,
  generateNextArmadaCode,
  generateNextPelangganCode,
  upsertArmada,
  upsertPelanggan,
} from "@/lib/sim";
import type {
  ArmadaCategory,
  ArmadaRecord,
  ArmadaServiceMode,
  ArmadaStatus,
  PelangganRecord,
  PelangganSegment,
  SimDatabase,
  ValidationError,
} from "@/lib/sim";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
} from "lucide-react";

interface MasterDataTabProps {
  db: SimDatabase;
  onUpdateDb: (next: SimDatabase, feedbackMessage: string) => void;
}

const ARMADA_CATEGORIES: ArmadaCategory[] = [
  "City Car / Hatchback",
  "MPV Keluarga",
  "MPV Premium",
  "Minibus / Rombongan",
];

const SERVICE_MODES: ArmadaServiceMode[] = ["Lepas Kunci", "Dengan Supir"];
const ARMADA_STATUSES: ArmadaStatus[] = ["Tersedia", "Disewa", "Perawatan"];
const PELANGGAN_SEGMENTS: PelangganSegment[] = [
  "Individu",
  "Keluarga",
  "Korporat / Dinas",
  "Rombongan Wisata",
];

const INPUT_CLS =
  "w-full h-9 rounded-lg border border-neutral-300 bg-white px-3 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none";
const LABEL_CLS = "block text-xs font-medium text-neutral-700 mb-1";

export default function MasterDataTab({ db, onUpdateDb }: MasterDataTabProps) {
  const [subTab, setSubTab] = useState<"armada" | "pelanggan" | "layanan">(
    "armada"
  );
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const [infoMsg, setInfoMsg] = useState<string>("");

  const [armadaMode, setArmadaMode] = useState<"create" | "update">("create");
  const [armadaForm, setArmadaForm] = useState<ArmadaRecord>(() => ({
    kode_armada: generateNextArmadaCode(db),
    nama_armada: "",
    kategori: "MPV Keluarga",
    layanan_default: "Lepas Kunci",
    kapasitas_penumpang: 7,
    tarif_harian: 350000,
    status_unit: "Tersedia",
    plat_nomor: "",
    sumber_data: "Aktual (Katalog Fajar Trans)",
    catatan: "",
  }));

  const [plgMode, setPlgMode] = useState<"create" | "update">("create");
  const [plgForm, setPlgForm] = useState<PelangganRecord>(() => ({
    kode_pelanggan: generateNextPelangganCode(db),
    nama_inisial: "",
    segmen: "Keluarga",
    kota_asal: "Kota Madiun",
    no_kontak_anonim: "0812-XXXX-",
    tanggal_daftar: "2026-12-06",
    sumber_data: "Data Dianonimkan",
  }));

  const resetArmadaForm = (targetDb: SimDatabase) => {
    setArmadaMode("create");
    setArmadaForm({
      kode_armada: generateNextArmadaCode(targetDb),
      nama_armada: "",
      kategori: "MPV Keluarga",
      layanan_default: "Lepas Kunci",
      kapasitas_penumpang: 7,
      tarif_harian: 350000,
      status_unit: "Tersedia",
      plat_nomor: "",
      sumber_data: "Aktual (Katalog Fajar Trans)",
      catatan: "",
    });
  };

  const resetPelangganForm = (targetDb: SimDatabase) => {
    setPlgMode("create");
    setPlgForm({
      kode_pelanggan: generateNextPelangganCode(targetDb),
      nama_inisial: "",
      segmen: "Keluarga",
      kota_asal: "Kota Madiun",
      no_kontak_anonim: "0812-XXXX-",
      tanggal_daftar: "2026-12-06",
      sumber_data: "Data Dianonimkan",
    });
  };

  const handleSaveArmada = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setInfoMsg("");
    const res = upsertArmada(db, armadaForm, armadaMode);
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    const msg =
      armadaMode === "create"
        ? `Armada ${armadaForm.kode_armada} (${armadaForm.nama_armada}) ditambahkan.`
        : `Armada ${armadaForm.kode_armada} diperbarui.`;
    onUpdateDb(res.data, msg);
    setInfoMsg(msg);
    resetArmadaForm(res.data);
  };

  const handleDeleteArmada = (kode: string) => {
    setErrors([]);
    setInfoMsg("");
    const res = deleteArmada(db, kode);
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    const msg = `Armada ${kode} dihapus.`;
    onUpdateDb(res.data, msg);
    setInfoMsg(msg);
    resetArmadaForm(res.data);
  };

  const handleSavePelanggan = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setInfoMsg("");
    const res = upsertPelanggan(db, plgForm, plgMode);
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    const msg =
      plgMode === "create"
        ? `Pelanggan ${plgForm.kode_pelanggan} (${plgForm.nama_inisial}) ditambahkan.`
        : `Pelanggan ${plgForm.kode_pelanggan} diperbarui.`;
    onUpdateDb(res.data, msg);
    setInfoMsg(msg);
    resetPelangganForm(res.data);
  };

  const handleDeletePelanggan = (kode: string) => {
    setErrors([]);
    setInfoMsg("");
    const res = deletePelanggan(db, kode);
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    const msg = `Pelanggan ${kode} dihapus.`;
    onUpdateDb(res.data, msg);
    setInfoMsg(msg);
    resetPelangganForm(res.data);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900 tracking-tight">
            Armada &amp; Pelanggan
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Kelola daftar unit kendaraan, pelanggan, dan paket layanan.
          </p>
        </div>

        <div className="inline-flex rounded-lg bg-neutral-100 p-1 self-start">
          {[
            { id: "armada" as const, label: `Armada (${db.armada.length})` },
            {
              id: "pelanggan" as const,
              label: `Pelanggan (${db.pelanggan.length})`,
            },
            {
              id: "layanan" as const,
              label: `Layanan (${db.layanan.length})`,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSubTab(tab.id);
                setErrors([]);
                setInfoMsg("");
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                subTab === tab.id
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {errors.length > 0 && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-800 space-y-1">
          <p className="font-medium flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            Perubahan tidak dapat disimpan
          </p>
          <ul className="list-disc pl-5 space-y-0.5">
            {errors.map((err, idx) => (
              <li key={`${err.field}-${idx}`}>
                <span className="font-mono font-medium">[{err.code}]</span>{" "}
                {err.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {infoMsg && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* === SUBTAB: ARMADA === */}
      {subTab === "armada" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSaveArmada}
            className="lg:col-span-4 bg-white rounded-xl border border-neutral-200 p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900">
                {armadaMode === "create"
                  ? "Tambah Unit Armada"
                  : `Ubah ${armadaForm.kode_armada}`}
              </h2>
              {armadaMode === "update" && (
                <button
                  type="button"
                  onClick={() => resetArmadaForm(db)}
                  className="text-xs text-neutral-500 hover:text-neutral-900 cursor-pointer"
                >
                  Batal
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Kode</label>
                <input
                  type="text"
                  value={armadaForm.kode_armada}
                  disabled={armadaMode === "update"}
                  onChange={(e) =>
                    setArmadaForm((p) => ({
                      ...p,
                      kode_armada: e.target.value,
                    }))
                  }
                  placeholder="ARM-12"
                  className={`${INPUT_CLS} font-mono disabled:bg-neutral-50 disabled:text-neutral-500`}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Plat Nomor</label>
                <input
                  type="text"
                  value={armadaForm.plat_nomor}
                  onChange={(e) =>
                    setArmadaForm((p) => ({ ...p, plat_nomor: e.target.value }))
                  }
                  placeholder="AE 1234 FT"
                  className={`${INPUT_CLS} font-mono`}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLS}>Nama Armada</label>
              <input
                type="text"
                value={armadaForm.nama_armada}
                onChange={(e) =>
                  setArmadaForm((p) => ({ ...p, nama_armada: e.target.value }))
                }
                placeholder="Innova Zenix"
                className={INPUT_CLS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Kategori</label>
                <select
                  value={armadaForm.kategori}
                  onChange={(e) =>
                    setArmadaForm((p) => ({
                      ...p,
                      kategori: e.target.value as ArmadaCategory,
                    }))
                  }
                  className={INPUT_CLS}
                >
                  {ARMADA_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Layanan</label>
                <select
                  value={armadaForm.layanan_default}
                  onChange={(e) =>
                    setArmadaForm((p) => ({
                      ...p,
                      layanan_default: e.target.value as ArmadaServiceMode,
                    }))
                  }
                  className={INPUT_CLS}
                >
                  {SERVICE_MODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className={LABEL_CLS}>Kursi</label>
                <input
                  type="number"
                  min={1}
                  max={35}
                  value={armadaForm.kapasitas_penumpang}
                  onChange={(e) =>
                    setArmadaForm((p) => ({
                      ...p,
                      kapasitas_penumpang: Number(e.target.value),
                    }))
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Tarif/Hari</label>
                <input
                  type="number"
                  min={0}
                  step={25000}
                  value={armadaForm.tarif_harian}
                  onChange={(e) =>
                    setArmadaForm((p) => ({
                      ...p,
                      tarif_harian: Number(e.target.value),
                    }))
                  }
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Status</label>
                <select
                  value={armadaForm.status_unit}
                  onChange={(e) =>
                    setArmadaForm((p) => ({
                      ...p,
                      status_unit: e.target.value as ArmadaStatus,
                    }))
                  }
                  className={INPUT_CLS}
                >
                  {ARMADA_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={LABEL_CLS}>Catatan</label>
              <input
                type="text"
                value={armadaForm.catatan}
                onChange={(e) =>
                  setArmadaForm((p) => ({ ...p, catatan: e.target.value }))
                }
                placeholder="Opsional"
                className={INPUT_CLS}
              />
            </div>

            <button
              type="submit"
              className="w-full h-9 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {armadaMode === "create" ? "Simpan Armada" : "Simpan Perubahan"}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-xl border border-neutral-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-neutral-100 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900">
                Daftar Armada ({db.armada.length})
              </h2>
              <span className="text-[11px] text-neutral-500">
                Unit yang memiliki riwayat transaksi dilindungi dari hapus
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-neutral-500 bg-neutral-50/60">
                    <th className="py-2.5 pl-5 pr-3 font-medium">Kode</th>
                    <th className="py-2.5 pr-3 font-medium">Armada</th>
                    <th className="py-2.5 pr-3 font-medium">Kategori</th>
                    <th className="py-2.5 pr-3 text-right font-medium">
                      Tarif/Hari
                    </th>
                    <th className="py-2.5 pr-3 font-medium">Status</th>
                    <th className="py-2.5 pr-5 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {db.armada.map((a) => (
                    <tr key={a.kode_armada} className="hover:bg-neutral-50">
                      <td className="py-2.5 pl-5 pr-3 font-mono font-medium text-neutral-900">
                        {a.kode_armada}
                      </td>
                      <td className="py-2.5 pr-3">
                        <p className="font-medium text-neutral-900">
                          {a.nama_armada}
                        </p>
                        <p className="text-[11px] text-neutral-500">
                          {a.plat_nomor} &middot; {a.kapasitas_penumpang} kursi
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 text-neutral-600">
                        {a.kategori}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-medium text-neutral-900 tabular-nums">
                        {formatRupiahSim(a.tarif_harian)}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-medium ${
                            a.status_unit === "Tersedia"
                              ? "bg-emerald-50 text-emerald-700"
                              : a.status_unit === "Disewa"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-neutral-100 text-neutral-600"
                          }`}
                        >
                          {a.status_unit}
                        </span>
                      </td>
                      <td className="py-2.5 pr-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          aria-label={`Ubah ${a.kode_armada}`}
                          onClick={() => {
                            setArmadaMode("update");
                            setArmadaForm({ ...a });
                            setErrors([]);
                            setInfoMsg("");
                          }}
                          className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Hapus ${a.kode_armada}`}
                          onClick={() => handleDeleteArmada(a.kode_armada)}
                          className="p-1.5 rounded-md text-neutral-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* === SUBTAB: PELANGGAN === */}
      {subTab === "pelanggan" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSavePelanggan}
            className="lg:col-span-4 bg-white rounded-xl border border-neutral-200 p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900">
                {plgMode === "create"
                  ? "Tambah Pelanggan"
                  : `Ubah ${plgForm.kode_pelanggan}`}
              </h2>
              {plgMode === "update" && (
                <button
                  type="button"
                  onClick={() => resetPelangganForm(db)}
                  className="text-xs text-neutral-500 hover:text-neutral-900 cursor-pointer"
                >
                  Batal
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Kode</label>
                <input
                  type="text"
                  value={plgForm.kode_pelanggan}
                  disabled={plgMode === "update"}
                  onChange={(e) =>
                    setPlgForm((p) => ({
                      ...p,
                      kode_pelanggan: e.target.value,
                    }))
                  }
                  className={`${INPUT_CLS} font-mono disabled:bg-neutral-50 disabled:text-neutral-500`}
                />
              </div>
              <div>
                <label className={LABEL_CLS}>Tanggal Daftar</label>
                <input
                  type="date"
                  value={plgForm.tanggal_daftar}
                  onChange={(e) =>
                    setPlgForm((p) => ({
                      ...p,
                      tanggal_daftar: e.target.value,
                    }))
                  }
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLS}>Nama / Inisial</label>
              <input
                type="text"
                value={plgForm.nama_inisial}
                onChange={(e) =>
                  setPlgForm((p) => ({ ...p, nama_inisial: e.target.value }))
                }
                placeholder="Contoh: Hendra P."
                className={INPUT_CLS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLS}>Segmen</label>
                <select
                  value={plgForm.segmen}
                  onChange={(e) =>
                    setPlgForm((p) => ({
                      ...p,
                      segmen: e.target.value as PelangganSegment,
                    }))
                  }
                  className={INPUT_CLS}
                >
                  {PELANGGAN_SEGMENTS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLS}>Kota Asal</label>
                <input
                  type="text"
                  value={plgForm.kota_asal}
                  onChange={(e) =>
                    setPlgForm((p) => ({ ...p, kota_asal: e.target.value }))
                  }
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLS}>Nomor Kontak</label>
              <input
                type="text"
                value={plgForm.no_kontak_anonim}
                onChange={(e) =>
                  setPlgForm((p) => ({
                    ...p,
                    no_kontak_anonim: e.target.value,
                  }))
                }
                placeholder="0812-XXXX-9012"
                className={`${INPUT_CLS} font-mono`}
              />
            </div>

            <button
              type="submit"
              className="w-full h-9 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {plgMode === "create" ? "Simpan Pelanggan" : "Simpan Perubahan"}
            </button>
          </form>

          <div className="lg:col-span-8 bg-white rounded-xl border border-neutral-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-neutral-100">
              <h2 className="text-sm font-semibold text-neutral-900">
                Daftar Pelanggan ({db.pelanggan.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-neutral-500 bg-neutral-50/60">
                    <th className="py-2.5 pl-5 pr-3 font-medium">Kode</th>
                    <th className="py-2.5 pr-3 font-medium">Nama</th>
                    <th className="py-2.5 pr-3 font-medium">Segmen</th>
                    <th className="py-2.5 pr-3 font-medium">Kota</th>
                    <th className="py-2.5 pr-3 font-medium">Kontak</th>
                    <th className="py-2.5 pr-5 text-right font-medium">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {db.pelanggan.map((p) => (
                    <tr key={p.kode_pelanggan} className="hover:bg-neutral-50">
                      <td className="py-2.5 pl-5 pr-3 font-mono font-medium text-neutral-900">
                        {p.kode_pelanggan}
                      </td>
                      <td className="py-2.5 pr-3 font-medium text-neutral-900">
                        {p.nama_inisial}
                      </td>
                      <td className="py-2.5 pr-3 text-neutral-600">
                        {p.segmen}
                      </td>
                      <td className="py-2.5 pr-3 text-neutral-600">
                        {p.kota_asal}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-neutral-500">
                        {p.no_kontak_anonim}
                      </td>
                      <td className="py-2.5 pr-5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          aria-label={`Ubah ${p.kode_pelanggan}`}
                          onClick={() => {
                            setPlgMode("update");
                            setPlgForm({ ...p });
                            setErrors([]);
                            setInfoMsg("");
                          }}
                          className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Hapus ${p.kode_pelanggan}`}
                          onClick={() => handleDeletePelanggan(p.kode_pelanggan)}
                          className="p-1.5 rounded-md text-neutral-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* === SUBTAB: LAYANAN === */}
      {subTab === "layanan" && (
        <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-100">
            <h2 className="text-sm font-semibold text-neutral-900">
              Paket Layanan ({db.layanan.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-100 text-neutral-500 bg-neutral-50/60">
                  <th className="py-2.5 pl-5 pr-3 font-medium">Kode</th>
                  <th className="py-2.5 pr-3 font-medium">Nama Layanan</th>
                  <th className="py-2.5 pr-3 text-right font-medium">
                    Biaya Supir/Hari
                  </th>
                  <th className="py-2.5 pr-5 font-medium">Keterangan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {db.layanan.map((l) => (
                  <tr key={l.kode_layanan} className="hover:bg-neutral-50">
                    <td className="py-2.5 pl-5 pr-3 font-mono font-medium text-neutral-900">
                      {l.kode_layanan}
                    </td>
                    <td className="py-2.5 pr-3 font-medium text-neutral-900">
                      {l.nama_layanan}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-medium text-neutral-900 tabular-nums">
                      {formatRupiahSim(l.biaya_supir_harian)}
                    </td>
                    <td className="py-2.5 pr-5 text-neutral-600">
                      {l.deskripsi}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
