"use client";

import { useState } from "react";
import {
  buildRecapReport,
  exportSewaToCsv,
  formatRupiah,
  formatTanggalId,
  getTodayWib,
} from "@/lib/admin";
import type { RentalData } from "@/lib/admin";
import { Download, Printer } from "lucide-react";

interface RekapSectionProps {
  data: RentalData;
}

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export default function RekapSection({ data }: RekapSectionProps) {
  const [selectedMonth, setSelectedMonth] = useState<string>("ALL");

  const report = buildRecapReport(data, selectedMonth);
  const todayIso = getTodayWib();
  const totalGabunganNilai = report.totalTagihan + report.kontrakTotalNilai;

  const handleDownloadCsv = () => {
    const csv = exportSewaToCsv(data, selectedMonth);
    const suffix = selectedMonth === "ALL" ? todayIso : selectedMonth;
    downloadFile(
      `Rekap_FajarTrans_${suffix}.csv`,
      csv,
      "text/csv;charset=utf-8;"
    );
  };

  return (
    <div className="space-y-6">
      <div className="hidden print:block pb-4 border-b border-neutral-300">
        <h1 className="text-lg font-bold text-neutral-900">
          Laporan Operasional Rental — Fajar Trans Madiun
        </h1>
        <p className="text-xs text-neutral-600 mt-0.5">
          Periode: {report.labelPeriode} &middot; Dicetak:{" "}
          {formatTanggalId(todayIso)}
        </p>
      </div>

      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1A1916] tracking-tight">
            Rekap &amp; Laporan
          </h1>
          <p className="text-sm text-[#615F58] mt-0.5">
            Ringkasan uang masuk (sewa &amp; kontrak) dan performa tiap armada
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            aria-label="Pilih periode bulan"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-10 rounded-xl border border-[#D8D4CA] bg-white px-3 text-sm text-[#1A1916] focus:border-[#C27200] focus:outline-none"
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
            className="h-10 px-3.5 rounded-xl border border-[#D8D4CA] bg-white hover:bg-[#F7F6F2] text-sm font-medium text-[#1A1916] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="h-10 px-3.5 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#F0A500]" />
            Cetak
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-[#E6E3DC] p-4">
          <p className="text-xs text-[#615F58]">Sewa &amp; Kontrak</p>
          <p className="text-2xl font-semibold text-[#1A1916] tabular-nums mt-1.5">
            {report.totalSewa}
          </p>
          <p className="text-xs text-[#7A786F] mt-1">
            {report.totalHari} hari
            {report.kontrakAktifCount > 0
              ? ` · ${report.kontrakAktifCount} kontrak`
              : ""}
            {report.totalBatal > 0 ? ` · ${report.totalBatal} batal` : ""}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6E3DC] p-4">
          <p className="text-xs text-[#615F58]">Total Nilai</p>
          <p className="text-2xl font-semibold text-[#1A1916] tabular-nums mt-1.5">
            {formatRupiah(totalGabunganNilai)}
          </p>
          <p className="text-xs text-[#7A786F] mt-1">{report.labelPeriode}</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6E3DC] p-4">
          <p className="text-xs text-[#615F58]">Uang Masuk</p>
          <p className="text-2xl font-semibold text-emerald-700 tabular-nums mt-1.5">
            {formatRupiah(report.gabunganUangMasuk)}
          </p>
          <p className="text-xs text-[#7A786F] mt-1">
            {report.kontrakUangMasuk > 0
              ? `Harian ${formatRupiah(report.uangMasuk)} · Kontrak ${formatRupiah(report.kontrakUangMasuk)}`
              : "DP & pelunasan diterima"}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6E3DC] p-4">
          <p className="text-xs text-[#615F58]">Sisa Belum Lunas</p>
          <p className="text-2xl font-semibold text-amber-800 tabular-nums mt-1.5">
            {formatRupiah(report.gabunganSisaTagihan)}
          </p>
          <p className="text-xs text-[#7A786F] mt-1">Menunggu pelunasan</p>
        </div>
      </div>

      <section className="bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EEECE6]">
          <h2 className="text-sm font-semibold text-[#1A1916]">
            Rekap Sewa Harian per Bulan
          </h2>
        </div>

        {report.perBulan.length === 0 ? (
          <p className="p-6 text-sm text-[#7A786F]">
            Belum ada catatan sewa harian untuk direkap.
          </p>
        ) : (
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#EEECE6] text-xs text-[#615F58] bg-[#FAF9F6]">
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
              <tbody className="divide-y divide-[#EEECE6]">
                {report.perBulan.map((row) => (
                  <tr key={row.bulanKey}>
                    <td className="py-3 px-5 font-medium text-[#1A1916]">
                      {row.labelBulan}
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums text-[#373631]">
                      {row.jumlahSewa}
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums text-[#373631]">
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

      <section className="bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EEECE6]">
          <h2 className="text-sm font-semibold text-[#1A1916]">
            Rekap per Mobil (Sewa &amp; Kontrak)
          </h2>
        </div>

        {report.perArmada.length === 0 ? (
          <p className="p-6 text-sm text-[#7A786F]">
            Belum ada mobil terdaftar.
          </p>
        ) : (
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#EEECE6] text-xs text-[#615F58] bg-[#FAF9F6]">
                  <th className="py-3 px-5 font-medium">Mobil</th>
                  <th className="py-3 pr-4 font-medium text-right">Trip</th>
                  <th className="py-3 pr-4 font-medium text-right">Kontrak</th>
                  <th className="py-3 pr-5 font-medium text-right">
                    Uang Masuk
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEECE6]">
                {report.perArmada.map((row) => (
                  <tr key={row.armadaId}>
                    <td className="py-3 px-5">
                      <p className="font-medium text-[#1A1916]">
                        {row.namaArmada}
                      </p>
                      <p className="text-xs text-[#7A786F]">
                        {row.platNomor || row.kategori}
                      </p>
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums text-[#373631]">
                      {row.jumlahTrip}
                    </td>
                    <td className="py-3 pr-4 text-right tabular-nums text-[#373631]">
                      {row.jumlahKontrak}
                    </td>
                    <td className="py-3 pr-5 text-right tabular-nums font-medium text-[#1A1916]">
                      {formatRupiah(row.uangMasuk)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
