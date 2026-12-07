"use client";

import { useState } from "react";
import {
  formatRupiahSim,
  queryFilterTransaksi,
  queryJoinedReservasi,
  queryRekapitulasi,
  verifyFiveManualTransactions,
} from "@/lib/sim";
import type {
  ArmadaCategory,
  PaymentStatus,
  SimDatabase,
  TransactionStatus,
} from "@/lib/sim";

interface QueryAnalyticsTabProps {
  db: SimDatabase;
}

const INPUT_CLS =
  "w-full h-9 rounded-lg border border-neutral-300 bg-white px-3 text-xs text-neutral-900 focus:border-neutral-900 focus:outline-none";

export default function QueryAnalyticsTab({ db }: QueryAnalyticsTabProps) {
  const [activeView, setActiveView] = useState<
    "filter" | "detail" | "rekap" | "cek"
  >("filter");

  const [startDate, setStartDate] = useState("2026-09-01");
  const [endDate, setEndDate] = useState("2026-12-31");
  const [statusTx, setStatusTx] = useState<TransactionStatus | "SEMUA">(
    "SEMUA"
  );
  const [statusBayar, setStatusBayar] = useState<PaymentStatus | "SEMUA">(
    "SEMUA"
  );
  const [kategori, setKategori] = useState<ArmadaCategory | "SEMUA">("SEMUA");
  const [searchText, setSearchText] = useState("");

  const q1 = queryFilterTransaksi(db, {
    startDate,
    endDate,
    status_transaksi: statusTx,
    status_pembayaran: statusBayar,
    kategori_armada: kategori,
    searchText,
  });
  const q2 = queryJoinedReservasi(db);
  const q3 = queryRekapitulasi(db, { startDate, endDate });
  const manualFive = verifyFiveManualTransactions(db);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-neutral-900 tracking-tight">
            Pencarian &amp; Rekap
          </h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Saring transaksi, lihat rincian gabungan, dan rekap omzet per
            periode.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-lg bg-neutral-100 p-1 self-start">
          {[
            { id: "filter" as const, label: "Filter" },
            { id: "detail" as const, label: "Rincian Gabungan" },
            { id: "rekap" as const, label: "Rekapitulasi" },
            { id: "cek" as const, label: "Cek Hitung" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveView(tab.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                activeView === tab.id
                  ? "bg-white text-neutral-900 shadow-xs"
                  : "text-neutral-600 hover:text-neutral-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* === FILTER TRANSAKSI === */}
      {activeView === "filter" && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setStatusTx("SEMUA");
                  setStatusBayar("DP 50%");
                  setKategori("SEMUA");
                  setSearchText("");
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 cursor-pointer"
              >
                DP 50%
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusTx("Pending");
                  setStatusBayar("Belum Bayar");
                  setKategori("SEMUA");
                  setSearchText("");
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 cursor-pointer"
              >
                Pending / Belum Bayar
              </button>
              <button
                type="button"
                onClick={() => {
                  setStartDate("2026-09-01");
                  setEndDate("2026-12-31");
                  setStatusTx("SEMUA");
                  setStatusBayar("SEMUA");
                  setKategori("SEMUA");
                  setSearchText("");
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white text-neutral-600 border border-neutral-300 hover:bg-neutral-50 cursor-pointer"
              >
                Reset
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Mulai
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Sampai
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className={INPUT_CLS}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Status Transaksi
                </label>
                <select
                  value={statusTx}
                  onChange={(e) =>
                    setStatusTx(e.target.value as TransactionStatus | "SEMUA")
                  }
                  className={INPUT_CLS}
                >
                  <option value="SEMUA">Semua</option>
                  <option value="Pending">Pending</option>
                  <option value="Dikonfirmasi">Dikonfirmasi</option>
                  <option value="Berjalan">Berjalan</option>
                  <option value="Selesai">Selesai</option>
                  <option value="Dibatalkan">Dibatalkan</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Pembayaran
                </label>
                <select
                  value={statusBayar}
                  onChange={(e) =>
                    setStatusBayar(e.target.value as PaymentStatus | "SEMUA")
                  }
                  className={INPUT_CLS}
                >
                  <option value="SEMUA">Semua</option>
                  <option value="Belum Bayar">Belum Bayar</option>
                  <option value="DP 50%">DP 50%</option>
                  <option value="Lunas">Lunas</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Kategori
                </label>
                <select
                  value={kategori}
                  onChange={(e) =>
                    setKategori(e.target.value as ArmadaCategory | "SEMUA")
                  }
                  className={INPUT_CLS}
                >
                  <option value="SEMUA">Semua</option>
                  <option value="City Car / Hatchback">City Car</option>
                  <option value="MPV Keluarga">MPV Keluarga</option>
                  <option value="MPV Premium">MPV Premium</option>
                  <option value="Minibus / Rombongan">Minibus</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-neutral-500 mb-1">
                  Kata Kunci
                </label>
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Tujuan / kode..."
                  className={INPUT_CLS}
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-neutral-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-neutral-900">
                Hasil: {q1.jumlah_baris} transaksi ({q1.jumlah_aktif_selesai}{" "}
                aktif/selesai)
              </span>
              <span className="font-semibold text-neutral-900 tabular-nums">
                Total valid: {formatRupiahSim(q1.total_nilai_terealisasi)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-neutral-500 bg-neutral-50/60">
                    <th className="py-2.5 pl-5 pr-3 font-medium">Kode</th>
                    <th className="py-2.5 pr-3 font-medium">Mulai</th>
                    <th className="py-2.5 pr-3 font-medium">Pelanggan</th>
                    <th className="py-2.5 pr-3 font-medium">Armada</th>
                    <th className="py-2.5 pr-3 font-medium">Tujuan</th>
                    <th className="py-2.5 pr-3 font-medium">Status</th>
                    <th className="py-2.5 pr-5 text-right font-medium">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {q1.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-6 text-center text-neutral-500"
                      >
                        Tidak ada transaksi sesuai filter.
                      </td>
                    </tr>
                  ) : (
                    q1.rows.map((r) => (
                      <tr key={r.kode_transaksi} className="hover:bg-neutral-50">
                        <td className="py-2.5 pl-5 pr-3 font-mono font-medium text-neutral-900">
                          {r.kode_transaksi}
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-neutral-600">
                          {r.tanggal_mulai}
                        </td>
                        <td className="py-2.5 pr-3 text-neutral-900">
                          {r.nama_pelanggan}
                        </td>
                        <td className="py-2.5 pr-3 text-neutral-700">
                          {r.nama_armada}
                        </td>
                        <td className="py-2.5 pr-3 text-neutral-600">
                          {r.tujuan_wisata}
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span className="text-neutral-700">
                            {r.status_transaksi}
                          </span>{" "}
                          <span className="text-neutral-400">&middot;</span>{" "}
                          <span
                            className={
                              r.status_pembayaran === "Lunas"
                                ? "text-emerald-700 font-medium"
                                : "text-amber-700 font-medium"
                            }
                          >
                            {r.status_pembayaran}
                          </span>
                        </td>
                        <td className="py-2.5 pr-5 text-right font-medium text-neutral-900 tabular-nums">
                          {formatRupiahSim(r.total_biaya)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* === RINCIAN GABUNGAN (JOIN 4 TABEL) === */}
      {activeView === "detail" && (
        <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-100">
            <h2 className="text-sm font-semibold text-neutral-900">
              Rincian Gabungan Transaksi ({q2.length} baris)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-100 text-neutral-500 bg-neutral-50/60">
                  <th className="py-2.5 pl-5 pr-3 font-medium">Kode</th>
                  <th className="py-2.5 pr-3 font-medium">Pelanggan</th>
                  <th className="py-2.5 pr-3 font-medium">Armada &amp; Plat</th>
                  <th className="py-2.5 pr-3 font-medium">Layanan</th>
                  <th className="py-2.5 pr-3 text-right font-medium">
                    Durasi
                  </th>
                  <th className="py-2.5 pr-3 text-right font-medium">
                    Tambahan
                  </th>
                  <th className="py-2.5 pr-3 text-right font-medium">Diskon</th>
                  <th className="py-2.5 pr-5 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {q2.map((r) => (
                  <tr key={r.kode_transaksi} className="hover:bg-neutral-50">
                    <td className="py-2.5 pl-5 pr-3 font-mono font-medium text-neutral-900 whitespace-nowrap">
                      {r.kode_transaksi}
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-neutral-900">
                        {r.nama_pelanggan}
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {r.segmen_pelanggan}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-neutral-900">
                        {r.nama_armada}
                      </p>
                      <p className="text-[11px] font-mono text-neutral-500">
                        {r.plat_nomor}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 text-neutral-600">
                      {r.nama_layanan}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {r.durasi_hari} hr
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-neutral-600">
                      {formatRupiahSim(r.biaya_tambahan)}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-emerald-700">
                      {r.diskon_persen > 0 ? `${r.diskon_persen}%` : "-"}
                    </td>
                    <td className="py-2.5 pr-5 text-right font-medium text-neutral-900 tabular-nums">
                      {formatRupiahSim(r.total_biaya)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* === REKAPITULASI === */}
      {activeView === "rekap" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-neutral-100">
              <h2 className="text-sm font-semibold text-neutral-900">
                Rekap per Kategori Armada
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-neutral-500 bg-neutral-50/60">
                    <th className="py-2.5 pl-5 pr-3 font-medium">Kategori</th>
                    <th className="py-2.5 pr-3 text-right font-medium">Trx</th>
                    <th className="py-2.5 pr-3 text-right font-medium">Hari</th>
                    <th className="py-2.5 pr-3 text-right font-medium">
                      Pendapatan
                    </th>
                    <th className="py-2.5 pr-5 text-right font-medium">
                      Porsi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {q3.rekap_per_kategori.map((c) => (
                    <tr key={c.kategori}>
                      <td className="py-2.5 pl-5 pr-3 font-medium text-neutral-900">
                        {c.kategori}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {c.jumlah_transaksi}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {c.total_hari_sewa}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-medium text-neutral-900 tabular-nums">
                        {formatRupiahSim(c.total_pendapatan)}
                      </td>
                      <td className="py-2.5 pr-5 text-right tabular-nums text-neutral-600">
                        {c.persentase_kontribusi}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-neutral-100">
              <h2 className="text-sm font-semibold text-neutral-900">
                Rekap per Paket Layanan
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-neutral-500 bg-neutral-50/60">
                    <th className="py-2.5 pl-5 pr-3 font-medium">Layanan</th>
                    <th className="py-2.5 pr-3 text-right font-medium">Trx</th>
                    <th className="py-2.5 pr-3 text-right font-medium">Hari</th>
                    <th className="py-2.5 pr-3 text-right font-medium">
                      Pendapatan
                    </th>
                    <th className="py-2.5 pr-5 text-right font-medium">
                      Porsi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {q3.rekap_per_layanan.map((l) => (
                    <tr key={l.kode_layanan}>
                      <td className="py-2.5 pl-5 pr-3 font-medium text-neutral-900">
                        {l.nama_layanan}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {l.jumlah_transaksi}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {l.total_hari_sewa}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-medium text-neutral-900 tabular-nums">
                        {formatRupiahSim(l.total_pendapatan)}
                      </td>
                      <td className="py-2.5 pr-5 text-right tabular-nums text-neutral-600">
                        {l.persentase_kontribusi}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* === CEK PERHITUNGAN === */}
      {activeView === "cek" && (
        <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-neutral-100">
            <h2 className="text-sm font-semibold text-neutral-900">
              Verifikasi Perhitungan Tarif (5 Sampel Transaksi)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-neutral-100 text-neutral-500 bg-neutral-50/60">
                  <th className="py-2.5 pl-5 pr-3 font-medium">Kode</th>
                  <th className="py-2.5 pr-3 font-medium">Armada</th>
                  <th className="py-2.5 pr-3 font-medium">Rincian Rumus</th>
                  <th className="py-2.5 pr-3 text-right font-medium">Manual</th>
                  <th className="py-2.5 pr-3 text-right font-medium">Sistem</th>
                  <th className="py-2.5 pr-5 text-center font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {manualFive.map((m) => (
                  <tr key={m.kode_transaksi}>
                    <td className="py-2.5 pl-5 pr-3 font-mono font-medium text-neutral-900">
                      {m.kode_transaksi}
                    </td>
                    <td className="py-2.5 pr-3 text-neutral-800">
                      {m.nama_armada}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[11px] text-neutral-500">
                      {m.rincian_rumus}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums font-medium">
                      {formatRupiahSim(m.hitung_manual)}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums font-medium">
                      {formatRupiahSim(m.nilai_sistem)}
                    </td>
                    <td className="py-2.5 pr-5 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                          m.sesuai
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {m.sesuai ? "Sesuai" : `Selisih ${m.selisih}`}
                      </span>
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
