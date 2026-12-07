"use client";

import { useState } from "react";
import {
  DATA_DICTIONARY,
  formatRupiahSim,
  runAllFiveTestScenarios,
  runThreeFormulaCases,
} from "@/lib/sim";
import type { SimDatabase, TestScenarioResult } from "@/lib/sim";
import { CheckCircle2, Play, Server, XCircle } from "lucide-react";

interface ErdAndTestingTabProps {
  db: SimDatabase;
  mode?: "testing" | "schema" | "both";
}

export default function ErdAndTestingTab({
  db,
  mode = "both",
}: ErdAndTestingTabProps) {
  const [scenarios, setScenarios] = useState<TestScenarioResult[]>(() =>
    runAllFiveTestScenarios(db)
  );
  const [runSource, setRunSource] = useState<"client" | "server">("client");
  const [loadingServer, setLoadingServer] = useState(false);
  const [serverError, setServerError] = useState("");
  const [activeTable, setActiveTable] = useState<string>(
    DATA_DICTIONARY[0].nama_tabel
  );

  const formulaCases = runThreeFormulaCases();
  const allPassed = scenarios.length === 5 && scenarios.every((s) => s.passed);

  const handleRunClientTests = () => {
    setServerError("");
    setScenarios(runAllFiveTestScenarios(db));
    setRunSource("client");
  };

  const handleRunServerTests = async () => {
    setLoadingServer(true);
    setServerError("");
    try {
      const res = await fetch("/api/sim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "run-tests", database: db }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        scenarios?: TestScenarioResult[];
        error?: string;
      };
      if (!res.ok || !Array.isArray(json.scenarios)) {
        setServerError(
          json.error ?? "Gagal menjalankan verifikasi pada server."
        );
      } else {
        setScenarios(json.scenarios);
        setRunSource("server");
      }
    } catch {
      setServerError("Tidak dapat terhubung ke server.");
    } finally {
      setLoadingServer(false);
    }
  };

  const selectedDict =
    DATA_DICTIONARY.find((t) => t.nama_tabel === activeTable) ??
    DATA_DICTIONARY[0];

  const showTesting = mode === "testing" || mode === "both";
  const showSchema = mode === "schema" || mode === "both";

  return (
    <div className="space-y-5">
      {showTesting && (
        <section className="bg-white rounded-xl border border-neutral-200 p-5 md:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-200">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">
                Pemeriksaan Integritas &amp; Validasi Sistem
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Dijalankan pada salinan terisolasi tanpa mengubah data transaksi
                aktif.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRunClientTests}
                className="h-9 px-3.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                Jalankan Cek Lokal
              </button>
              <button
                type="button"
                disabled={loadingServer}
                onClick={handleRunServerTests}
                className="h-9 px-3.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Server className="w-3.5 h-3.5" />
                {loadingServer ? "Memeriksa..." : "Cek via Server"}
              </button>
            </div>
          </div>

          {serverError && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {serverError}
            </div>
          )}

          <div
            className={`rounded-lg px-4 py-3 border flex items-center justify-between text-xs ${
              allPassed
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-red-50 border-red-200 text-red-900"
            }`}
          >
            <div className="flex items-center gap-2 font-medium">
              {allPassed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <XCircle className="w-4 h-4 text-red-600" />
              )}
              <span>
                {scenarios.filter((s) => s.passed).length} / {scenarios.length}{" "}
                pemeriksaan lulus
              </span>
            </div>
            <span className="font-mono text-[11px] text-neutral-600">
              {runSource === "server" ? "Server (/api/sim)" : "Lokal"}
            </span>
          </div>

          <div className="divide-y divide-neutral-200 border border-neutral-200 rounded-xl overflow-hidden">
            {scenarios.map((sc) => (
              <div key={sc.kode} className="p-4 bg-white space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-medium px-2 py-0.5 rounded bg-neutral-100 text-neutral-700">
                      {sc.kode}
                    </span>
                    <h3 className="text-xs font-semibold text-neutral-900">
                      {sc.nama}
                    </h3>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
                      sc.passed
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {sc.passed ? "Lulus" : "Gagal"}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <p className="text-[11px] text-neutral-400 mb-0.5">
                      Masukan
                    </p>
                    <p className="text-neutral-700">{sc.input_uji}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-neutral-400 mb-0.5">
                      Ekspektasi
                    </p>
                    <p className="text-neutral-700">{sc.ekspektasi}</p>
                  </div>
                  <div>
                    <p className="text-[11px] text-neutral-400 mb-0.5">
                      Hasil Aktual
                    </p>
                    <p className="text-neutral-900 font-medium">
                      {sc.hasil_aktual}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Cek Rumus Tarif */}
          <div className="pt-2">
            <h3 className="text-xs font-semibold text-neutral-800 mb-2.5">
              Verifikasi Rumus Tarif (3 Kasus Hitung)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-2 pr-3 font-medium">Kode</th>
                    <th className="py-2 pr-3 font-medium">Kasus</th>
                    <th className="py-2 pr-3 font-medium">Rumus</th>
                    <th className="py-2 pr-3 text-right font-medium">Manual</th>
                    <th className="py-2 pr-3 text-right font-medium">Sistem</th>
                    <th className="py-2 text-center font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {formulaCases.map((c) => (
                    <tr key={c.kode}>
                      <td className="py-2 pr-3 font-mono font-medium text-neutral-900">
                        {c.kode}
                      </td>
                      <td className="py-2 pr-3 text-neutral-700">
                        {c.deskripsi}
                      </td>
                      <td className="py-2 pr-3 font-mono text-[11px] text-neutral-500">
                        {c.rumus}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums font-medium">
                        {formatRupiahSim(c.ekspektasi_manual)}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums font-medium">
                        {formatRupiahSim(c.hasil_formula)}
                      </td>
                      <td className="py-2 text-center">
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-medium text-[11px]">
                          {c.sesuai ? "Sesuai" : "Selisih"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {showSchema && (
        <>
          {/* Diagram Relasi Tabel (Light & Clean) */}
          <section className="bg-white rounded-xl border border-neutral-200 p-5 md:p-6 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">
                Diagram Relasi Basis Data (5 Tabel)
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Relasi kunci utama (PK) dan kunci tamu (FK) dengan proteksi
                hapus RESTRICT.
              </p>
            </div>

            <div className="rounded-lg bg-neutral-50 border border-neutral-200 p-4 overflow-x-auto">
              <svg
                viewBox="0 0 880 385"
                className="w-full min-w-[720px] h-auto block"
                role="img"
                aria-label="Diagram Relasi Basis Data Fajar Trans Madiun"
              >
                <path
                  d="M 230 80 L 315 80 L 315 170 L 340 170"
                  fill="none"
                  stroke="#a3a3a3"
                  strokeWidth="1.5"
                />
                <text x="242" y="72" fill="#525252" fontSize="10.5" fontWeight="600">
                  1 : N (RESTRICT)
                </text>

                <path
                  d="M 230 220 L 340 220"
                  fill="none"
                  stroke="#a3a3a3"
                  strokeWidth="1.5"
                />
                <text x="242" y="212" fill="#525252" fontSize="10.5" fontWeight="600">
                  1 : N (RESTRICT)
                </text>

                <path
                  d="M 230 332 L 315 332 L 315 265 L 340 265"
                  fill="none"
                  stroke="#a3a3a3"
                  strokeWidth="1.5"
                />
                <text x="242" y="324" fill="#525252" fontSize="10.5" fontWeight="600">
                  1 : N (RESTRICT)
                </text>

                <g transform="translate(20, 20)">
                  <rect width="210" height="118" rx="8" fill="#ffffff" stroke="#d4d4d4" />
                  <rect width="210" height="28" rx="8" fill="#171717" />
                  <text x="12" y="18" fill="#ffffff" fontSize="11.5" fontWeight="600">
                    pelanggan ({db.pelanggan.length})
                  </text>
                  <text x="12" y="48" fill="#b45309" fontSize="11" fontWeight="600">
                    PK kode_pelanggan
                  </text>
                  <text x="12" y="66" fill="#404040" fontSize="10.5">
                    nama_inisial, segmen
                  </text>
                  <text x="12" y="84" fill="#404040" fontSize="10.5">
                    kota_asal, no_kontak_anonim
                  </text>
                  <text x="12" y="102" fill="#737373" fontSize="10">
                    tanggal_daftar
                  </text>
                </g>

                <g transform="translate(20, 158)">
                  <rect width="210" height="118" rx="8" fill="#ffffff" stroke="#d4d4d4" />
                  <rect width="210" height="28" rx="8" fill="#171717" />
                  <text x="12" y="18" fill="#ffffff" fontSize="11.5" fontWeight="600">
                    armada ({db.armada.length})
                  </text>
                  <text x="12" y="48" fill="#b45309" fontSize="11" fontWeight="600">
                    PK kode_armada
                  </text>
                  <text x="12" y="66" fill="#404040" fontSize="10.5">
                    nama_armada, kategori
                  </text>
                  <text x="12" y="84" fill="#404040" fontSize="10.5">
                    tarif_harian, kapasitas
                  </text>
                  <text x="12" y="102" fill="#737373" fontSize="10">
                    layanan_default, status_unit
                  </text>
                </g>

                <g transform="translate(20, 296)">
                  <rect width="210" height="72" rx="8" fill="#ffffff" stroke="#d4d4d4" />
                  <rect width="210" height="26" rx="8" fill="#171717" />
                  <text x="12" y="17" fill="#ffffff" fontSize="11.5" fontWeight="600">
                    layanan ({db.layanan.length})
                  </text>
                  <text x="12" y="44" fill="#b45309" fontSize="11" fontWeight="600">
                    PK kode_layanan
                  </text>
                  <text x="12" y="60" fill="#404040" fontSize="10.5">
                    nama_layanan, biaya_supir_harian
                  </text>
                </g>

                <g transform="translate(340, 52)">
                  <rect width="275" height="282" rx="8" fill="#ffffff" stroke="#d97706" strokeWidth="1.5" />
                  <rect width="275" height="30" rx="8" fill="#d97706" />
                  <text x="14" y="20" fill="#ffffff" fontSize="12" fontWeight="700">
                    transaksi_reservasi ({db.transaksi.length})
                  </text>
                  <text x="14" y="52" fill="#b45309" fontSize="11" fontWeight="700">
                    PK kode_transaksi
                  </text>
                  <text x="14" y="72" fill="#171717" fontSize="10.5" fontWeight="600">
                    FK kode_pelanggan &rarr; pelanggan
                  </text>
                  <text x="14" y="92" fill="#171717" fontSize="10.5" fontWeight="600">
                    FK kode_armada &rarr; armada
                  </text>
                  <text x="14" y="112" fill="#171717" fontSize="10.5" fontWeight="600">
                    FK kode_layanan &rarr; layanan
                  </text>
                  <line x1="14" y1="124" x2="260" y2="124" stroke="#e5e5e5" />
                  <text x="14" y="144" fill="#404040" fontSize="10.5">
                    tanggal_pesan, mulai, selesai
                  </text>
                  <text x="14" y="164" fill="#404040" fontSize="10.5">
                    durasi_hari (1..30), tarif_snapshot
                  </text>
                  <text x="14" y="184" fill="#404040" fontSize="10.5">
                    biaya_tambahan (&ge;0), diskon (0..30%)
                  </text>
                  <text x="14" y="206" fill="#b45309" fontSize="10.5" fontWeight="600">
                    subtotal, nominal_diskon, total_biaya
                  </text>
                  <text x="14" y="228" fill="#404040" fontSize="10.5">
                    status_transaksi, status_pembayaran
                  </text>
                  <text x="14" y="248" fill="#737373" fontSize="10.5">
                    tujuan_wisata, catatan
                  </text>
                </g>

                <g transform="translate(650, 120)">
                  <rect width="210" height="148" rx="8" fill="#ffffff" stroke="#d4d4d4" />
                  <rect width="210" height="28" rx="8" fill="#171717" />
                  <text x="12" y="18" fill="#ffffff" fontSize="11.5" fontWeight="600">
                    lokasi_gis ({db.lokasi_gis.length})
                  </text>
                  <text x="12" y="48" fill="#b45309" fontSize="11" fontWeight="600">
                    PK kode_lokasi
                  </text>
                  <text x="12" y="68" fill="#404040" fontSize="10.5">
                    nama_lokasi, kategori
                  </text>
                  <text x="12" y="88" fill="#404040" fontSize="10.5">
                    latitude, longitude (WGS-84)
                  </text>
                  <text x="12" y="108" fill="#404040" fontSize="10.5">
                    tautan_maps
                  </text>
                  <text x="12" y="128" fill="#737373" fontSize="10">
                    kegunaan_operasional
                  </text>
                </g>
                <path
                  d="M 615 194 L 650 194"
                  fill="none"
                  stroke="#a3a3a3"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
              </svg>
            </div>
          </section>

          {/* Kamus Data */}
          <section className="bg-white rounded-xl border border-neutral-200 p-5 md:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-neutral-900">
                Spesifikasi Kolom &amp; Validasi
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {DATA_DICTIONARY.map((tbl) => (
                  <button
                    key={tbl.nama_tabel}
                    type="button"
                    onClick={() => setActiveTable(tbl.nama_tabel)}
                    className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                      activeTable === tbl.nama_tabel
                        ? "bg-neutral-900 text-white"
                        : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                    }`}
                  >
                    {tbl.nama_tabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-2 pr-3 font-medium">Kolom</th>
                    <th className="py-2 pr-3 font-medium">Tipe</th>
                    <th className="py-2 pr-3 font-medium">Kunci</th>
                    <th className="py-2 pr-3 font-medium">Wajib</th>
                    <th className="py-2 pr-3 font-medium">Validasi</th>
                    <th className="py-2 font-medium">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {selectedDict.fields.map((f) => (
                    <tr key={f.nama_field}>
                      <td className="py-2 pr-3 font-mono font-medium text-neutral-900">
                        {f.nama_field}
                      </td>
                      <td className="py-2 pr-3 font-mono text-neutral-600">
                        {f.tipe_data}
                      </td>
                      <td className="py-2 pr-3 font-mono text-neutral-700">
                        {f.kunci}
                      </td>
                      <td className="py-2 pr-3 text-neutral-700">
                        {f.wajib ? "Ya" : "Opsional"}
                      </td>
                      <td className="py-2 pr-3 text-neutral-600">
                        {f.aturan_validasi}
                      </td>
                      <td className="py-2 text-neutral-600">{f.keterangan}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
