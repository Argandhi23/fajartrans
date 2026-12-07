"use client";

import {
  formatRupiahSim,
  generateFinancialSummaryReport,
  generateFleetUtilizationAndDecisionsReport,
  queryFilterTransaksi,
  resolveFullPeriodConfig,
} from "@/lib/sim";
import type { SimDatabase } from "@/lib/sim";
import { ArrowRight } from "lucide-react";

interface SimOverviewTabProps {
  db: SimDatabase;
  onNavigateTab: (tab: string) => void;
}

export default function SimOverviewTab({
  db,
  onNavigateTab,
}: SimOverviewTabProps) {
  const fullPeriod = resolveFullPeriodConfig(db);
  const report = generateFinancialSummaryReport(db, fullPeriod);
  const fleetReport = generateFleetUtilizationAndDecisionsReport(
    db,
    fullPeriod
  );
  const availableCars = db.armada.filter(
    (a) => a.status_unit === "Tersedia"
  ).length;
  const maxMonthRev = Math.max(
    1,
    ...report.rekap_per_bulan.map((m) => m.total_pendapatan)
  );
  const unpaid = queryFilterTransaksi(db, {
    startDate: fullPeriod.startDate,
    endDate: fullPeriod.endDate,
  }).rows.filter(
    (r) =>
      r.status_transaksi !== "Dibatalkan" && r.status_pembayaran !== "Lunas"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900 tracking-tight">
            Ringkasan Operasional
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Periode aktif: {fullPeriod.label}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab("transaksi")}
          className="self-start sm:self-auto px-3.5 h-9 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium transition-colors cursor-pointer"
        >
          + Reservasi Baru
        </button>
      </div>

      {/* 4 Flat KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-neutral-200 p-4">
          <p className="text-xs font-medium text-neutral-500">
            Pendapatan Terealisasi
          </p>
          <p className="text-2xl font-semibold text-neutral-900 tabular-nums mt-1.5">
            {formatRupiahSim(report.total_pendapatan_terealisasi)}
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            {report.total_transaksi_aktif_selesai} transaksi &middot;{" "}
            {report.total_hari_sewa} hari sewa
          </p>
        </div>

        <div className="bg-white rounded-xl border border-neutral-200 p-4">
          <p className="text-xs font-medium text-neutral-500">
            Sisa Tagihan (Piutang)
          </p>
          <p className="text-2xl font-semibold text-neutral-900 tabular-nums mt-1.5">
            {formatRupiahSim(report.total_piutang_dp_belum_bayar)}
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            Kas masuk: {formatRupiahSim(report.total_pembayaran_lunas)}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-neutral-200 p-4">
          <p className="text-xs font-medium text-neutral-500">Armada Siap</p>
          <p className="text-2xl font-semibold text-neutral-900 tabular-nums mt-1.5">
            {availableCars} / {db.armada.length} Unit
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            {db.armada.length - availableCars} unit sedang disewa/perawatan
          </p>
        </div>

        <div className="bg-white rounded-xl border border-neutral-200 p-4">
          <p className="text-xs font-medium text-neutral-500">
            Pelanggan &amp; Transaksi
          </p>
          <p className="text-2xl font-semibold text-neutral-900 tabular-nums mt-1.5">
            {db.pelanggan.length} / {db.transaksi.length}
          </p>
          <p className="text-xs text-neutral-500 mt-1">
            {db.layanan.length} layanan &middot; {db.lokasi_gis.length} titik
            lokasi
          </p>
        </div>
      </div>

      {/* Tren Bulanan & Kontribusi Kategori */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white rounded-xl border border-neutral-200 p-5">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">
                Pendapatan Bulanan
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Akumulasi transaksi aktif dan selesai
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("laporan")}
              className="text-xs font-medium text-neutral-600 hover:text-neutral-900 inline-flex items-center gap-1 cursor-pointer"
            >
              Laporan
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-4">
            {report.rekap_per_bulan.map((m) => {
              const widthPct = Math.max(
                6,
                Math.round((m.total_pendapatan / maxMonthRev) * 100)
              );
              return (
                <div key={m.periode_bulan} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-neutral-800">
                      {m.label_bulan}
                    </span>
                    <span className="font-semibold text-neutral-900 tabular-nums">
                      {formatRupiahSim(m.total_pendapatan)}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-neutral-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-amber-500"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-neutral-500">
                    <span>{m.jumlah_transaksi} transaksi</span>
                    <span>{m.total_hari_sewa} hari sewa</span>
                    {m.transaksi_batal > 0 && (
                      <span className="text-red-600">
                        {m.transaksi_batal} batal
                      </span>
                    )}
                    {m.nominal_belum_lunas > 0 && (
                      <span className="text-amber-700">
                        Piutang {formatRupiahSim(m.nominal_belum_lunas)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white rounded-xl border border-neutral-200 p-5 flex flex-col">
          <h2 className="text-sm font-semibold text-neutral-900">
            Kontribusi per Kategori
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5 mb-4">
            Distribusi omzet berdasarkan kelas armada
          </p>
          <div className="divide-y divide-neutral-100 flex-1">
            {report.rekap_per_kategori.map((cat) => (
              <div
                key={cat.kategori}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-neutral-900 truncate">
                    {cat.kategori}
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    {cat.jumlah_transaksi} transaksi &middot;{" "}
                    {cat.total_hari_sewa} hari
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs font-semibold text-neutral-900 tabular-nums">
                    {formatRupiahSim(cat.total_pendapatan)}
                  </p>
                  <p className="text-[11px] text-neutral-500 tabular-nums">
                    {cat.persentase_kontribusi}%
                  </p>
                </div>
              </div>
            ))}
          </div>
          {fleetReport.armada_terlaris && (
            <div className="mt-4 pt-3 border-t border-neutral-100 text-xs text-neutral-600">
              Unit tertinggi:{" "}
              <span className="font-medium text-neutral-900">
                {fleetReport.armada_terlaris.nama_armada}
              </span>{" "}
              ({formatRupiahSim(fleetReport.armada_terlaris.total_pendapatan)})
            </div>
          )}
        </div>
      </div>

      {/* Tagihan Perlu Tindak Lanjut */}
      <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-100 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">
              Tagihan Belum Lunas ({unpaid.length})
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Reservasi dengan status DP 50% atau belum bayar
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("query")}
            className="text-xs font-medium text-neutral-600 hover:text-neutral-900 inline-flex items-center gap-1 cursor-pointer"
          >
            Semua Filter
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {unpaid.length === 0 ? (
          <p className="px-5 py-6 text-xs text-neutral-500">
            Seluruh transaksi aktif telah lunas.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-100 text-neutral-500 bg-neutral-50/60">
                  <th className="py-2.5 px-5 font-medium">Kode</th>
                  <th className="py-2.5 pr-4 font-medium">Pelanggan</th>
                  <th className="py-2.5 pr-4 font-medium">Armada</th>
                  <th className="py-2.5 pr-4 font-medium">Jadwal</th>
                  <th className="py-2.5 pr-4 font-medium">Pembayaran</th>
                  <th className="py-2.5 pr-5 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {unpaid.slice(0, 6).map((row) => (
                  <tr key={row.kode_transaksi} className="hover:bg-neutral-50">
                    <td className="py-2.5 px-5 font-mono font-medium text-neutral-900">
                      {row.kode_transaksi}
                    </td>
                    <td className="py-2.5 pr-4 text-neutral-800">
                      {row.nama_pelanggan}
                    </td>
                    <td className="py-2.5 pr-4 text-neutral-700">
                      {row.nama_armada}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-neutral-500">
                      {row.tanggal_mulai}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-medium ${
                          row.status_pembayaran === "DP 50%"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {row.status_pembayaran}
                      </span>
                    </td>
                    <td className="py-2.5 pr-5 text-right font-medium text-neutral-900 tabular-nums">
                      {formatRupiahSim(row.total_biaya)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
