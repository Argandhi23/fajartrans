"use client";

import { useState } from "react";
import {
  exportTableToCsv,
  formatRupiahSim,
  generateFinancialSummaryReport,
  generateFleetUtilizationAndDecisionsReport,
  resolveFullPeriodConfig,
} from "@/lib/sim";
import type { SimDatabase } from "@/lib/sim";
import { Download, Printer } from "lucide-react";

interface ReportsTabProps {
  db: SimDatabase;
}

type PeriodPreset = "all" | "sep" | "okt" | "nov" | "custom";

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ReportsTab({ db }: ReportsTabProps) {
  const [preset, setPreset] = useState<PeriodPreset>("all");
  const [customStart, setCustomStart] = useState("2026-09-01");
  const [customEnd, setCustomEnd] = useState("2026-12-31");

  const fullPeriod = resolveFullPeriodConfig(db);

  const periodConfig = (() => {
    switch (preset) {
      case "sep":
        return {
          startDate: "2026-09-01",
          endDate: "2026-09-30",
          label: "September 2026",
        };
      case "okt":
        return {
          startDate: "2026-10-01",
          endDate: "2026-10-31",
          label: "Oktober 2026",
        };
      case "nov":
        return {
          startDate: "2026-11-01",
          endDate: "2026-11-30",
          label: "November 2026",
        };
      case "custom":
        return {
          startDate: customStart,
          endDate: customEnd,
          label: `${customStart} s.d. ${customEnd}`,
        };
      default:
        return fullPeriod;
    }
  })();

  const report1 = generateFinancialSummaryReport(db, periodConfig);
  const report2 = generateFleetUtilizationAndDecisionsReport(db, periodConfig);

  const handleExportReportCsv = () => {
    const csv = exportTableToCsv(
      [
        "Kode Armada",
        "Nama Armada",
        "Kategori",
        "Tarif Harian (Rp)",
        "Jumlah Trip",
        "Total Hari Sewa",
        "Utilisasi (%)",
        "Total Pendapatan (Rp)",
        "Status Unit",
      ],
      report2.utilisasi_armada.map((u) => [
        u.kode_armada,
        u.nama_armada,
        u.kategori,
        u.tarif_harian,
        u.jumlah_trip,
        u.total_hari_sewa,
        u.utilisasi_persen,
        u.total_pendapatan,
        u.status_unit,
      ])
    );
    triggerDownload(
      `Laporan_FajarTrans_${periodConfig.startDate}_${periodConfig.endDate}.csv`,
      csv,
      "text/csv;charset=utf-8;"
    );
  };

  return (
    <div className="space-y-5">
      {/* Header + Actions */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900 tracking-tight">
            Laporan Operasional
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Ringkasan pendapatan, utilisasi armada, dan catatan operasional.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportReportCsv}
            className="h-9 px-3.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="h-9 px-3.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak / PDF
          </button>
        </div>
      </div>

      {/* Period Filter */}
      <div className="no-print flex flex-wrap items-center gap-2">
        {[
          {
            id: "all" as const,
            label:
              fullPeriod.endDate === "2026-11-30"
                ? "Sep–Nov 2026"
                : "Semua Periode",
          },
          { id: "sep" as const, label: "September 2026" },
          { id: "okt" as const, label: "Oktober 2026" },
          { id: "nov" as const, label: "November 2026" },
          { id: "custom" as const, label: "Rentang Kustom" },
        ].map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setPreset(p.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              preset === p.id
                ? "bg-neutral-900 text-white border-neutral-900"
                : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
            }`}
          >
            {p.label}
          </button>
        ))}

        {preset === "custom" && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="h-8 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs"
            />
            <span className="text-xs text-neutral-500">s.d.</span>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="h-8 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs"
            />
          </div>
        )}
      </div>

      {/* LAPORAN PENDAPATAN */}
      <section className="bg-white rounded-xl border border-neutral-200 p-5 md:p-6 space-y-5 print:border-neutral-300 print:p-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-neutral-200">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">
              Laporan Pendapatan &amp; Transaksi — Fajar Trans Madiun
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Periode: {report1.periode_label}
            </p>
          </div>
          <p className="text-xs text-neutral-500 tabular-nums">
            {report1.total_transaksi_aktif_selesai} transaksi valid &middot;{" "}
            {report1.total_transaksi_dibatalkan} batal
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-lg bg-neutral-50 border border-neutral-200/80">
            <p className="text-[11px] font-medium text-neutral-500">
              Total Pendapatan
            </p>
            <p className="text-lg font-semibold text-neutral-900 tabular-nums mt-1">
              {formatRupiahSim(report1.total_pendapatan_terealisasi)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-neutral-50 border border-neutral-200/80">
            <p className="text-[11px] font-medium text-neutral-500">
              Kas Diterima
            </p>
            <p className="text-lg font-semibold text-emerald-700 tabular-nums mt-1">
              {formatRupiahSim(report1.total_pembayaran_lunas)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-neutral-50 border border-neutral-200/80">
            <p className="text-[11px] font-medium text-neutral-500">
              Sisa Tagihan
            </p>
            <p className="text-lg font-semibold text-amber-700 tabular-nums mt-1">
              {formatRupiahSim(report1.total_piutang_dp_belum_bayar)}
            </p>
          </div>
          <div className="p-3.5 rounded-lg bg-neutral-50 border border-neutral-200/80">
            <p className="text-[11px] font-medium text-neutral-500">
              Rata-rata / Transaksi
            </p>
            <p className="text-lg font-semibold text-neutral-900 tabular-nums mt-1">
              {formatRupiahSim(report1.rata_rata_nilai_transaksi)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="overflow-x-auto">
            <h3 className="text-xs font-semibold text-neutral-700 mb-2">
              Per Kategori Armada
            </h3>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="py-2 pr-2 font-medium">Kategori</th>
                  <th className="py-2 pr-2 text-right font-medium">Trx</th>
                  <th className="py-2 pr-2 text-right font-medium">Hari</th>
                  <th className="py-2 pr-2 text-right font-medium">
                    Pendapatan
                  </th>
                  <th className="py-2 text-right font-medium">Porsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {report1.rekap_per_kategori.map((c) => (
                  <tr key={c.kategori}>
                    <td className="py-2 pr-2 font-medium text-neutral-900">
                      {c.kategori}
                    </td>
                    <td className="py-2 pr-2 text-right tabular-nums">
                      {c.jumlah_transaksi}
                    </td>
                    <td className="py-2 pr-2 text-right tabular-nums">
                      {c.total_hari_sewa}
                    </td>
                    <td className="py-2 pr-2 text-right font-medium text-neutral-900 tabular-nums">
                      {formatRupiahSim(c.total_pendapatan)}
                    </td>
                    <td className="py-2 text-right tabular-nums text-neutral-600">
                      {c.persentase_kontribusi}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto">
            <h3 className="text-xs font-semibold text-neutral-700 mb-2">
              Per Jenis Layanan
            </h3>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="py-2 pr-2 font-medium">Layanan</th>
                  <th className="py-2 pr-2 text-right font-medium">Trx</th>
                  <th className="py-2 pr-2 text-right font-medium">Hari</th>
                  <th className="py-2 pr-2 text-right font-medium">
                    Pendapatan
                  </th>
                  <th className="py-2 text-right font-medium">Porsi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {report1.rekap_per_layanan.map((l) => (
                  <tr key={l.kode_layanan}>
                    <td className="py-2 pr-2 font-medium text-neutral-900">
                      {l.nama_layanan}
                    </td>
                    <td className="py-2 pr-2 text-right tabular-nums">
                      {l.jumlah_transaksi}
                    </td>
                    <td className="py-2 pr-2 text-right tabular-nums">
                      {l.total_hari_sewa}
                    </td>
                    <td className="py-2 pr-2 text-right font-medium text-neutral-900 tabular-nums">
                      {formatRupiahSim(l.total_pendapatan)}
                    </td>
                    <td className="py-2 text-right tabular-nums text-neutral-600">
                      {l.persentase_kontribusi}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* LAPORAN UTILISASI ARMADA */}
      <section className="bg-white rounded-xl border border-neutral-200 p-5 md:p-6 space-y-5 print:break-before-page print:border-neutral-300 print:p-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-neutral-200">
          <div>
            <h2 className="text-base font-semibold text-neutral-900">
              Laporan Utilisasi {report2.utilisasi_armada.length} Unit Armada
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Basis perhitungan: {report2.jumlah_hari_periode} hari kalender
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-200 text-neutral-500">
                <th className="py-2 pr-3 font-medium">Kode</th>
                <th className="py-2 pr-3 font-medium">Armada</th>
                <th className="py-2 pr-3 font-medium">Kategori</th>
                <th className="py-2 pr-3 text-right font-medium">Tarif/Hari</th>
                <th className="py-2 pr-3 text-right font-medium">Trip</th>
                <th className="py-2 pr-3 text-right font-medium">Hari Sewa</th>
                <th className="py-2 pr-3 text-right font-medium">Utilisasi</th>
                <th className="py-2 text-right font-medium">Pendapatan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {report2.utilisasi_armada.map((u) => (
                <tr key={u.kode_armada} className="hover:bg-neutral-50">
                  <td className="py-2 pr-3 font-mono font-medium text-neutral-900">
                    {u.kode_armada}
                  </td>
                  <td className="py-2 pr-3 font-medium text-neutral-900">
                    {u.nama_armada}
                  </td>
                  <td className="py-2 pr-3 text-neutral-600">{u.kategori}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-neutral-600">
                    {formatRupiahSim(u.tarif_harian)}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {u.jumlah_trip}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {u.total_hari_sewa} hr
                  </td>
                  <td className="py-2 pr-3 text-right font-medium text-neutral-900 tabular-nums">
                    {u.utilisasi_persen}%
                  </td>
                  <td className="py-2 text-right font-semibold text-neutral-900 tabular-nums">
                    {formatRupiahSim(u.total_pendapatan)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Catatan Rekomendasi Operasional */}
        <div className="pt-4 border-t border-neutral-200 space-y-3">
          <h3 className="text-sm font-semibold text-neutral-900">
            Catatan &amp; Rekomendasi Operasional
          </h3>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {report2.rekomendasi_manajemen.map((rec) => (
              <div
                key={rec.id}
                className="rounded-lg bg-neutral-50 border border-neutral-200/80 p-4 flex flex-col gap-2 print:break-inside-avoid"
              >
                <p className="text-[11px] font-mono text-neutral-500">
                  {rec.id} &middot; {rec.periode_acuan}
                </p>
                <h4 className="text-xs font-semibold text-neutral-900 leading-snug">
                  {rec.judul}
                </h4>
                <p className="text-xs text-neutral-600 leading-relaxed">
                  {rec.dasar_data}
                </p>
                <p className="text-xs text-neutral-800 leading-relaxed">
                  <strong className="font-medium text-neutral-900">
                    Tindakan:
                  </strong>{" "}
                  {rec.rekomendasi_tindakan}
                </p>
                <p className="text-[11px] text-neutral-500 leading-relaxed pt-2 border-t border-neutral-200 mt-auto">
                  Asumsi: {rec.asumsi} Batasan: {rec.keterbatasan}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
