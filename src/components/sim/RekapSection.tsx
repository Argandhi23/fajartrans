"use client";

import { useRef, useState } from "react";
import {
  buildRecapReport,
  exportSewaToCsv,
  formatRupiah,
  formatTanggalId,
  getTodayWib,
  serializeBackupJson,
} from "@/lib/sim";
import type { RentalData, StorageMode } from "@/lib/sim";
import {
  Cloud,
  Download,
  HardDrive,
  Printer,
  RefreshCw,
  RotateCcw,
  Upload,
} from "lucide-react";

interface RekapSectionProps {
  data: RentalData;
  storageMode: StorageMode;
  busy: boolean;
  onRestoreBackup: (jsonText: string) => Promise<{ ok: boolean; error?: string }>;
  onResetAll: () => Promise<void>;
  onRefreshCloud?: () => void;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function RekapSection({
  data,
  storageMode,
  busy,
  onRestoreBackup,
  onResetAll,
  onRefreshCloud,
}: RekapSectionProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>("ALL");
  const [backupError, setBackupError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const report = buildRecapReport(data, selectedMonth);
  const todayIso = getTodayWib();
  const totalGabunganNilai = report.totalTagihan + report.kontrakTotalNilai;

  const handleDownloadCsv = () => {
    const csv = exportSewaToCsv(data);
    downloadFile(
      `Rekap_FajarTrans_${todayIso}.csv`,
      csv,
      "text/csv;charset=utf-8;"
    );
  };

  const handleDownloadBackup = () => {
    const json = serializeBackupJson(data);
    downloadFile(
      `Cadangan_FajarTrans_${todayIso}.json`,
      json,
      "application/json;charset=utf-8;"
    );
  };

  const handleUploadBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupError("");
    try {
      const text = await file.text();
      const res = await onRestoreBackup(text);
      if (!res.ok) {
        setBackupError(res.error ?? "File cadangan tidak valid.");
      }
    } catch {
      setBackupError("Gagal membaca file cadangan.");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <div className="space-y-6">
      {/* Kop Cetak PDF */}
      <div className="hidden print:block pb-4 border-b border-neutral-300">
        <h1 className="text-lg font-bold text-neutral-900">
          Laporan Operasional Rental — Fajar Trans Madiun
        </h1>
        <p className="text-xs text-neutral-600 mt-0.5">
          Periode: {report.labelPeriode} &middot; Dicetak:{" "}
          {formatTanggalId(todayIso)}
        </p>
      </div>

      {/* Header Layar */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#181A17] tracking-tight">
            Rekap &amp; Data
          </h1>
          <p className="text-sm text-[#5C615A] mt-0.5">
            Ringkasan uang masuk (sewa &amp; kontrak), performa mobil, dan
            cadangan data
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Pilih periode bulan"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-10 rounded-xl border border-[#D6D9D3] bg-white px-3 text-sm text-[#181A17] focus:border-[#181A17] focus:outline-none"
          >
            <option value="ALL">Semua Waktu</option>
            {report.daftarBulan.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="h-10 px-3.5 rounded-xl border border-[#D6D9D3] bg-white hover:bg-[#F6F7F5] text-sm font-medium text-[#181A17] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="h-10 px-3.5 rounded-xl bg-[#181A17] hover:bg-[#2C2F2A] text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak
          </button>
        </div>
      </div>

      {/* 4 Ringkasan Periode */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-[#E5E7E3] p-4">
          <p className="text-xs text-[#5C615A]">Sewa &amp; Kontrak</p>
          <p className="text-2xl font-semibold text-[#181A17] tabular-nums mt-1.5">
            {report.totalSewa}
          </p>
          <p className="text-xs text-[#6B7068] mt-1">
            {report.totalHari} hari
            {report.kontrakAktifCount > 0
              ? ` · ${report.kontrakAktifCount} kontrak`
              : ""}
            {report.totalBatal > 0 ? ` · ${report.totalBatal} batal` : ""}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7E3] p-4">
          <p className="text-xs text-[#5C615A]">Total Nilai</p>
          <p className="text-2xl font-semibold text-[#181A17] tabular-nums mt-1.5">
            {formatRupiah(totalGabunganNilai)}
          </p>
          <p className="text-xs text-[#6B7068] mt-1">{report.labelPeriode}</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7E3] p-4">
          <p className="text-xs text-[#5C615A]">Uang Masuk</p>
          <p className="text-2xl font-semibold text-emerald-700 tabular-nums mt-1.5">
            {formatRupiah(report.gabunganUangMasuk)}
          </p>
          <p className="text-xs text-[#6B7068] mt-1">
            {report.kontrakUangMasuk > 0
              ? `Harian ${formatRupiah(report.uangMasuk)} · Kontrak ${formatRupiah(report.kontrakUangMasuk)}`
              : "DP & pelunasan diterima"}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7E3] p-4">
          <p className="text-xs text-[#5C615A]">Sisa Belum Lunas</p>
          <p className="text-2xl font-semibold text-amber-800 tabular-nums mt-1.5">
            {formatRupiah(report.gabunganSisaTagihan)}
          </p>
          <p className="text-xs text-[#6B7068] mt-1">Menunggu pelunasan</p>
        </div>
      </div>

      {/* Rekap Sewa Harian per Bulan */}
      <section className="bg-white rounded-2xl border border-[#E5E7E3] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ECEEE9]">
          <h2 className="text-sm font-semibold text-[#181A17]">
            Rekap Sewa Harian per Bulan
          </h2>
        </div>

        {report.perBulan.length === 0 ? (
          <p className="p-6 text-sm text-[#6B7068]">
            Belum ada catatan sewa harian untuk direkap.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#ECEEE9] text-xs text-[#5C615A] bg-[#FAFBF9]">
                  <th className="py-3 px-5 font-medium">Bulan</th>
                  <th className="py-3 pr-4 font-medium text-right">Sewa</th>
                  <th className="py-3 pr-4 font-medium text-right">Hari</th>
                  <th className="py-3 pr-4 font-medium text-right">
                    Uang Masuk
                  </th>
                  <th className="py-3 pr-5 font-medium text-right">
                    Belum Lunas
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEE9]">
                {report.perBulan.map((row) => (
                  <tr key={row.bulanKey}>
                    <td className="py-3 px-5 font-medium text-[#181A17]">
                      {row.labelBulan}
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums text-[#373B35]">
                      {row.jumlahSewa}
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums text-[#373B35]">
                      {row.totalHari}
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums font-medium text-emerald-700">
                      {formatRupiah(row.uangMasuk)}
                    </td>
                    <td className="py-3 pr-5 text-right tabular-nums text-amber-800">
                      {formatRupiah(row.sisaTagihan)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Rekap per Mobil */}
      <section className="bg-white rounded-2xl border border-[#E5E7E3] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ECEEE9]">
          <h2 className="text-sm font-semibold text-[#181A17]">
            Rekap per Mobil (Sewa &amp; Kontrak)
          </h2>
        </div>

        {report.perArmada.length === 0 ? (
          <p className="p-6 text-sm text-[#6B7068]">
            Belum ada mobil terdaftar.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#ECEEE9] text-xs text-[#5C615A] bg-[#FAFBF9]">
                  <th className="py-3 px-5 font-medium">Mobil</th>
                  <th className="py-3 pr-4 font-medium text-right">Trip</th>
                  <th className="py-3 pr-4 font-medium text-right">Kontrak</th>
                  <th className="py-3 pr-5 font-medium text-right">
                    Uang Masuk
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECEEE9]">
                {report.perArmada.map((row) => (
                  <tr key={row.armadaId}>
                    <td className="py-3 px-5">
                      <p className="font-medium text-[#181A17]">
                        {row.namaArmada}
                      </p>
                      <p className="text-xs text-[#6B7068]">
                        {row.platNomor || row.kategori}
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums text-[#373B35]">
                      {row.jumlahTrip}
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums text-[#373B35]">
                      {row.jumlahKontrak}
                    </td>
                    <td className="py-3 pr-5 text-right tabular-nums font-medium text-[#181A17]">
                      {formatRupiah(row.uangMasuk)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Penyimpanan & Cadangan Data */}
      <section className="no-print bg-white rounded-2xl border border-[#E5E7E3] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            {storageMode === "supabase" ? (
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700 shrink-0">
                <Cloud className="w-5 h-5" />
              </div>
            ) : (
              <div className="p-2 rounded-xl bg-amber-50 text-amber-800 shrink-0">
                <HardDrive className="w-5 h-5" />
              </div>
            )}
            <div>
              <h2 className="text-sm font-semibold text-[#181A17]">
                {storageMode === "supabase"
                  ? "Database Cloud Terhubung (Supabase)"
                  : "Penyimpanan Lokal Perangkat"}
              </h2>
              <p className="text-xs text-[#5C615A] mt-0.5 leading-relaxed max-w-xl">
                {storageMode === "supabase"
                  ? "Semua catatan mobil, sewa, dan kontrak tersimpan di database cloud dan otomatis sinkron di HP maupun laptop."
                  : "Data tersimpan di browser perangkat ini. Simpan cadangan secara berkala, atau hubungkan database Supabase (SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY) agar data sinkron otomatis di semua HP dan laptop."}
              </p>
            </div>
          </div>

          {storageMode === "supabase" && onRefreshCloud && (
            <button
              type="button"
              disabled={busy}
              onClick={onRefreshCloud}
              className="self-start h-9 px-3 rounded-xl border border-[#D6D9D3] bg-white hover:bg-[#F6F7F5] text-xs font-medium text-[#181A17] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Muat Ulang
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#ECEEE9]">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="h-9 px-3.5 rounded-xl border border-[#D6D9D3] bg-white hover:bg-[#F6F7F5] text-xs font-medium text-[#181A17] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Simpan Cadangan (JSON)
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="h-9 px-3.5 rounded-xl border border-[#D6D9D3] bg-white hover:bg-[#F6F7F5] text-xs font-medium text-[#181A17] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            Pulihkan Cadangan
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            onChange={handleUploadBackup}
            className="hidden"
          />

          {confirmReset ? (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await onResetAll();
                  setConfirmReset(false);
                }}
                className="h-9 px-3.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
              >
                Ya, Kosongkan ke 0
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-9 px-3 rounded-xl text-xs text-[#5C615A] hover:bg-[#F6F7F5] cursor-pointer"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmReset(true)}
              className="h-9 px-3.5 rounded-xl text-xs font-medium text-red-700 hover:bg-red-50 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Semua ke 0
            </button>
          )}
        </div>

        {backupError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
            {backupError}
          </div>
        )}
      </section>
    </div>
  );
}
