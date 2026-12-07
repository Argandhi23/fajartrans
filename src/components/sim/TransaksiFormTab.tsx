"use client";

import { useState } from "react";
import { companyInfo } from "@/lib/data";
import {
  addDaysToIsoDate,
  calculateDaysBetween,
  calculateReservationFormula,
  deleteTransaksi,
  formatRupiahSim,
  generateNextTransaksiCode,
  queryJoinedReservasi,
  suggestDiscountPercent,
  updateTransaksiStatus,
  upsertTransaksi,
} from "@/lib/sim";
import type {
  PaymentStatus,
  SimDatabase,
  TransactionStatus,
  TransaksiInput,
  ValidationError,
} from "@/lib/sim";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  MessageCircle,
  Plus,
  Trash2,
} from "lucide-react";

interface TransaksiFormTabProps {
  db: SimDatabase;
  onUpdateDb: (next: SimDatabase, feedbackMessage: string) => void;
}

const TX_STATUSES: TransactionStatus[] = [
  "Pending",
  "Dikonfirmasi",
  "Berjalan",
  "Selesai",
  "Dibatalkan",
];
const PAY_STATUSES: PaymentStatus[] = ["Belum Bayar", "DP 50%", "Lunas"];

const INPUT_CLS =
  "w-full h-9 rounded-lg border border-neutral-300 bg-white px-3 text-xs text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none";
const LABEL_CLS = "block text-xs font-medium text-neutral-700 mb-1";

function buildDefaultTxForm(db: SimDatabase): TransaksiInput {
  const defaultStart = "2026-12-08";
  const defaultDurasi = 2;
  return {
    kode_transaksi: generateNextTransaksiCode(db),
    tanggal_pesan: "2026-12-06",
    tanggal_mulai: defaultStart,
    tanggal_selesai: addDaysToIsoDate(defaultStart, defaultDurasi),
    durasi_hari: defaultDurasi,
    kode_pelanggan: db.pelanggan[0]?.kode_pelanggan ?? "PLG-001",
    kode_armada: db.armada[4]?.kode_armada ?? "ARM-05",
    kode_layanan: db.layanan[2]?.kode_layanan ?? "LYN-03",
    biaya_tambahan: 300000,
    diskon_persen: 0,
    status_transaksi: "Dikonfirmasi",
    status_pembayaran: "DP 50%",
    tujuan_wisata: "",
    sumber_data: "Input Uji Langsung",
    catatan: "",
  };
}

export default function TransaksiFormTab({
  db,
  onUpdateDb,
}: TransaksiFormTabProps) {
  const [mode, setMode] = useState<"create" | "update">("create");
  const [form, setForm] = useState<TransaksiInput>(() => buildDefaultTxForm(db));
  const [manualCodeInput, setManualCodeInput] = useState(false);
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const [infoMsg, setInfoMsg] = useState("");
  const [searchTx, setSearchTx] = useState("");

  const joinedRows = queryJoinedReservasi(db);
  const filteredRows = searchTx.trim()
    ? joinedRows.filter((r) => {
        const q = searchTx.toLowerCase();
        return (
          r.kode_transaksi.toLowerCase().includes(q) ||
          r.nama_pelanggan.toLowerCase().includes(q) ||
          r.nama_armada.toLowerCase().includes(q) ||
          r.tujuan_wisata.toLowerCase().includes(q)
        );
      })
    : joinedRows;

  const selectedArmada = db.armada.find(
    (a) => a.kode_armada === form.kode_armada.trim().toUpperCase()
  );
  const effectiveTarif =
    form.tarif_harian_snapshot && form.tarif_harian_snapshot > 0
      ? form.tarif_harian_snapshot
      : selectedArmada?.tarif_harian ?? 0;

  const liveFormula = calculateReservationFormula({
    tarif_harian: effectiveTarif,
    durasi_hari: form.durasi_hari,
    biaya_tambahan: form.biaya_tambahan,
    diskon_persen: form.diskon_persen,
  });

  const handleArmadaChange = (kodeArmada: string) => {
    const armada = db.armada.find((a) => a.kode_armada === kodeArmada);
    const layanan = db.layanan.find((l) => l.kode_layanan === form.kode_layanan);
    const suggestedExtra =
      armada?.layanan_default === "Dengan Supir"
        ? 0
        : (layanan?.biaya_supir_harian ?? 0) * Math.max(1, form.durasi_hari);

    setForm((prev) => ({
      ...prev,
      kode_armada: kodeArmada,
      tarif_harian_snapshot: undefined,
      biaya_tambahan: suggestedExtra,
    }));
  };

  const handleLayananChange = (kodeLayanan: string) => {
    const layanan = db.layanan.find((l) => l.kode_layanan === kodeLayanan);
    const suggestedExtra =
      selectedArmada?.layanan_default === "Dengan Supir"
        ? 0
        : (layanan?.biaya_supir_harian ?? 0) * Math.max(1, form.durasi_hari);

    setForm((prev) => ({
      ...prev,
      kode_layanan: kodeLayanan,
      biaya_tambahan: suggestedExtra,
    }));
  };

  const handleDurationOrStartChange = (
    nextStart: string,
    nextDurasi: number
  ) => {
    const safeDurasi = Number.isFinite(nextDurasi) ? nextDurasi : 0;
    const nextEnd =
      safeDurasi >= 1
        ? addDaysToIsoDate(nextStart, safeDurasi)
        : form.tanggal_selesai;
    const suggested = suggestDiscountPercent(safeDurasi);
    setForm((prev) => ({
      ...prev,
      tanggal_mulai: nextStart,
      durasi_hari: safeDurasi,
      tanggal_selesai: nextEnd,
      diskon_persen:
        prev.diskon_persen === 0 && suggested > 0
          ? suggested
          : prev.diskon_persen,
    }));
  };

  const handleEndDateChange = (nextEnd: string) => {
    const diff = calculateDaysBetween(form.tanggal_mulai, nextEnd);
    setForm((prev) => ({
      ...prev,
      tanggal_selesai: nextEnd,
      durasi_hari: Number.isFinite(diff) && diff >= 1 ? diff : prev.durasi_hari,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrors([]);
    setInfoMsg("");
    const res = upsertTransaksi(db, form, mode);
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    const msg =
      mode === "create"
        ? `Reservasi ${res.data.record.kode_transaksi} tersimpan (${formatRupiahSim(res.data.record.total_biaya)}).`
        : `Reservasi ${res.data.record.kode_transaksi} diperbarui.`;
    onUpdateDb(res.data.db, msg);
    setInfoMsg(msg);
    setMode("create");
    setForm(buildDefaultTxForm(res.data.db));
  };

  const handleQuickStatus = (
    kode: string,
    status_transaksi: TransactionStatus,
    status_pembayaran: PaymentStatus
  ) => {
    setErrors([]);
    const res = updateTransaksiStatus(
      db,
      kode,
      status_transaksi,
      status_pembayaran
    );
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    const msg = `Status ${kode} diperbarui: ${status_transaksi} / ${status_pembayaran}.`;
    onUpdateDb(res.data, msg);
    setInfoMsg(msg);
  };

  const handleDelete = (kode: string) => {
    setErrors([]);
    const res = deleteTransaksi(db, kode);
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    const msg = `Transaksi ${kode} dihapus.`;
    onUpdateDb(res.data, msg);
    setInfoMsg(msg);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900 tracking-tight">
            Reservasi
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Catat pemesanan armada, hitung biaya otomatis, dan kirim ringkasan
            WhatsApp.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setManualCodeInput((v) => !v)}
          className={`self-start sm:self-auto px-3 h-8 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
            manualCodeInput
              ? "bg-neutral-900 text-white border-neutral-900"
              : "bg-white text-neutral-700 border-neutral-300 hover:bg-neutral-50"
          }`}
        >
          {manualCodeInput ? "Input Kode Manual: Aktif" : "Input Kode Manual"}
        </button>
      </div>

      {errors.length > 0 && (
        <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs text-red-800 space-y-1">
          <p className="font-medium flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            Reservasi ditolak ({errors.length} validasi)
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

      {/* Form Input + Ringkasan Tarif */}
      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        <div className="lg:col-span-8 bg-white rounded-xl border border-neutral-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900">
              {mode === "create"
                ? "Reservasi Baru"
                : `Ubah ${form.kode_transaksi}`}
            </h2>
            {mode === "update" && (
              <button
                type="button"
                onClick={() => {
                  setMode("create");
                  setForm(buildDefaultTxForm(db));
                }}
                className="text-xs text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                Batal
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Kode Transaksi</label>
              <input
                type="text"
                value={form.kode_transaksi}
                disabled={mode === "update"}
                onChange={(e) =>
                  setForm((p) => ({ ...p, kode_transaksi: e.target.value }))
                }
                className={`${INPUT_CLS} font-mono disabled:bg-neutral-50 disabled:text-neutral-500`}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Tanggal Pesan</label>
              <input
                type="date"
                value={form.tanggal_pesan}
                onChange={(e) =>
                  setForm((p) => ({ ...p, tanggal_pesan: e.target.value }))
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Tujuan / Rute</label>
              <input
                type="text"
                value={form.tujuan_wisata}
                onChange={(e) =>
                  setForm((p) => ({ ...p, tujuan_wisata: e.target.value }))
                }
                placeholder="Contoh: Telaga Sarangan"
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Pelanggan</label>
              {manualCodeInput ? (
                <input
                  type="text"
                  value={form.kode_pelanggan}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, kode_pelanggan: e.target.value }))
                  }
                  placeholder="PLG-001"
                  className={`${INPUT_CLS} font-mono`}
                />
              ) : (
                <select
                  value={form.kode_pelanggan}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, kode_pelanggan: e.target.value }))
                  }
                  className={INPUT_CLS}
                >
                  {db.pelanggan.map((p) => (
                    <option key={p.kode_pelanggan} value={p.kode_pelanggan}>
                      {p.kode_pelanggan} — {p.nama_inisial}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className={LABEL_CLS}>Armada</label>
              {manualCodeInput ? (
                <input
                  type="text"
                  value={form.kode_armada}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, kode_armada: e.target.value }))
                  }
                  placeholder="ARM-05"
                  className={`${INPUT_CLS} font-mono`}
                />
              ) : (
                <select
                  value={form.kode_armada}
                  onChange={(e) => handleArmadaChange(e.target.value)}
                  className={INPUT_CLS}
                >
                  {db.armada.map((a) => (
                    <option key={a.kode_armada} value={a.kode_armada}>
                      {a.nama_armada} ({formatRupiahSim(a.tarif_harian)})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className={LABEL_CLS}>Layanan</label>
              {manualCodeInput ? (
                <input
                  type="text"
                  value={form.kode_layanan}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, kode_layanan: e.target.value }))
                  }
                  placeholder="LYN-03"
                  className={`${INPUT_CLS} font-mono`}
                />
              ) : (
                <select
                  value={form.kode_layanan}
                  onChange={(e) => handleLayananChange(e.target.value)}
                  className={INPUT_CLS}
                >
                  {db.layanan.map((l) => (
                    <option key={l.kode_layanan} value={l.kode_layanan}>
                      {l.nama_layanan}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={LABEL_CLS}>Tanggal Mulai</label>
              <input
                type="date"
                value={form.tanggal_mulai}
                onChange={(e) =>
                  handleDurationOrStartChange(e.target.value, form.durasi_hari)
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Durasi (Hari)</label>
              <input
                type="number"
                min={1}
                max={30}
                value={form.durasi_hari === 0 ? "" : form.durasi_hari}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === "") {
                    setForm((p) => ({ ...p, durasi_hari: 0 }));
                    return;
                  }
                  handleDurationOrStartChange(form.tanggal_mulai, Number(val));
                }}
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Tanggal Selesai</label>
              <input
                type="date"
                value={form.tanggal_selesai}
                onChange={(e) => handleEndDateChange(e.target.value)}
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className={LABEL_CLS}>Biaya Tambahan</label>
              <input
                type="number"
                min={0}
                step={50000}
                value={form.biaya_tambahan}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    biaya_tambahan: Number(e.target.value),
                  }))
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Diskon (%)</label>
              <input
                type="number"
                min={0}
                max={30}
                value={form.diskon_persen}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    diskon_persen: Number(e.target.value),
                  }))
                }
                className={INPUT_CLS}
              />
            </div>
            <div>
              <label className={LABEL_CLS}>Status</label>
              <select
                value={form.status_transaksi}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    status_transaksi: e.target.value as TransactionStatus,
                  }))
                }
                className={INPUT_CLS}
              >
                {TX_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL_CLS}>Pembayaran</label>
              <select
                value={form.status_pembayaran}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    status_pembayaran: e.target.value as PaymentStatus,
                  }))
                }
                className={INPUT_CLS}
              >
                {PAY_STATUSES.map((s) => (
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
              value={form.catatan}
              onChange={(e) =>
                setForm((p) => ({ ...p, catatan: e.target.value }))
              }
              placeholder="Catatan penjemputan atau permintaan khusus"
              className={INPUT_CLS}
            />
          </div>
        </div>

        {/* Ringkasan Perhitungan Biaya */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-neutral-200 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-neutral-900">
            Ringkasan Biaya
          </h2>

          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-neutral-500">Tarif harian</dt>
              <dd className="font-medium text-neutral-900 tabular-nums">
                {formatRupiahSim(effectiveTarif)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-500">
                Sewa ({form.durasi_hari || 0} hari)
              </dt>
              <dd className="font-medium text-neutral-900 tabular-nums">
                {formatRupiahSim(liveFormula.biaya_sewa_armada)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-500">Biaya tambahan</dt>
              <dd className="font-medium text-neutral-900 tabular-nums">
                {formatRupiahSim(form.biaya_tambahan)}
              </dd>
            </div>
            <div className="flex justify-between pt-2 border-t border-neutral-100">
              <dt className="text-neutral-500">Subtotal</dt>
              <dd className="font-medium text-neutral-900 tabular-nums">
                {formatRupiahSim(liveFormula.subtotal)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-neutral-500">
                Diskon ({form.diskon_persen}%)
              </dt>
              <dd className="font-medium text-emerald-700 tabular-nums">
                -{formatRupiahSim(liveFormula.nominal_diskon)}
              </dd>
            </div>
            <div className="flex justify-between pt-3 border-t border-neutral-200 text-sm">
              <dt className="font-semibold text-neutral-900">Total Biaya</dt>
              <dd className="font-semibold text-neutral-900 tabular-nums">
                {formatRupiahSim(liveFormula.total_biaya)}
              </dd>
            </div>
          </dl>

          {form.durasi_hari >= 5 && (
            <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Sewa {form.durasi_hari} hari memenuhi syarat potongan 10%.
            </p>
          )}

          <button
            type="submit"
            className="w-full h-10 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {mode === "create" ? "Simpan Reservasi" : "Simpan Perubahan"}
          </button>
        </div>
      </form>

      {/* Tabel Riwayat Reservasi */}
      <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-neutral-900">
            Riwayat Reservasi ({filteredRows.length})
          </h2>
          <input
            type="text"
            value={searchTx}
            onChange={(e) => setSearchTx(e.target.value)}
            placeholder="Cari kode, pelanggan, armada, tujuan..."
            className="w-full sm:w-64 h-8 rounded-lg border border-neutral-300 bg-white px-3 text-xs placeholder:text-neutral-400 focus:border-neutral-900 focus:outline-none"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-100 text-neutral-500 bg-neutral-50/60">
                <th className="py-2.5 pl-5 pr-3 font-medium">Kode</th>
                <th className="py-2.5 pr-3 font-medium">Jadwal</th>
                <th className="py-2.5 pr-3 font-medium">Pelanggan</th>
                <th className="py-2.5 pr-3 font-medium">Armada &amp; Tujuan</th>
                <th className="py-2.5 pr-3 text-right font-medium">Total</th>
                <th className="py-2.5 pr-3 font-medium">Status</th>
                <th className="py-2.5 pr-5 text-right font-medium">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filteredRows.map((row) => {
                const waText = encodeURIComponent(
                  `Halo ${row.nama_pelanggan}, berikut konfirmasi reservasi Fajar Trans Madiun:\n` +
                    `Kode: ${row.kode_transaksi}\n` +
                    `Armada: ${row.nama_armada} (${row.plat_nomor})\n` +
                    `Jadwal: ${row.tanggal_mulai} s.d. ${row.tanggal_selesai} (${row.durasi_hari} hari)\n` +
                    `Tujuan: ${row.tujuan_wisata}\n` +
                    `Total: ${formatRupiahSim(row.total_biaya)} (${row.status_pembayaran})`
                );

                return (
                  <tr
                    key={row.kode_transaksi}
                    className="hover:bg-neutral-50 align-middle"
                  >
                    <td className="py-2.5 pl-5 pr-3 font-mono font-medium text-neutral-900 whitespace-nowrap">
                      {row.kode_transaksi}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <p className="font-mono text-neutral-800">
                        {row.tanggal_mulai}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {row.durasi_hari} hari
                      </p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-neutral-900">
                        {row.nama_pelanggan}
                      </p>
                      <p className="text-[11px] font-mono text-neutral-500">
                        {row.kode_pelanggan}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-neutral-900">
                        {row.nama_armada}
                      </p>
                      <p className="text-[11px] text-neutral-500 truncate max-w-[200px]">
                        {row.tujuan_wisata}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-medium text-neutral-900 tabular-nums whitespace-nowrap">
                      {formatRupiahSim(row.total_biaya)}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                            row.status_transaksi === "Selesai"
                              ? "bg-emerald-50 text-emerald-700"
                              : row.status_transaksi === "Dibatalkan"
                                ? "bg-red-50 text-red-700"
                                : "bg-neutral-100 text-neutral-700"
                          }`}
                        >
                          {row.status_transaksi}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                            row.status_pembayaran === "Lunas"
                              ? "bg-emerald-50 text-emerald-700"
                              : row.status_pembayaran === "DP 50%"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-red-50 text-red-700"
                          }`}
                        >
                          {row.status_pembayaran}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 pr-5 text-right whitespace-nowrap">
                      {row.status_pembayaran !== "Lunas" &&
                        row.status_transaksi !== "Dibatalkan" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleQuickStatus(
                                row.kode_transaksi,
                                "Selesai",
                                "Lunas"
                              )
                            }
                            className="mr-1.5 px-2 py-1 rounded-md text-[11px] font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                          >
                            Lunasi
                          </button>
                        )}
                      <a
                        href={`https://wa.me/${companyInfo.whatsapp}?text=${waText}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Kirim ringkasan via WhatsApp"
                        className="inline-flex p-1.5 rounded-md text-neutral-500 hover:text-emerald-700 hover:bg-emerald-50"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        aria-label={`Ubah ${row.kode_transaksi}`}
                        onClick={() => {
                          const raw = db.transaksi.find(
                            (t) => t.kode_transaksi === row.kode_transaksi
                          );
                          if (!raw) return;
                          setMode("update");
                          setManualCodeInput(false);
                          setForm({ ...raw });
                          setErrors([]);
                          setInfoMsg("");
                        }}
                        className="p-1.5 rounded-md text-neutral-500 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Hapus ${row.kode_transaksi}`}
                        onClick={() => handleDelete(row.kode_transaksi)}
                        className="p-1.5 rounded-md text-neutral-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
