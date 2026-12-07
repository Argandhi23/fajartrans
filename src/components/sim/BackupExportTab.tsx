"use client";

import { useRef, useState } from "react";
import {
  createBackupEnvelope,
  createInitialDatabase,
  exportTableToCsv,
  formatRupiahSim,
  parseAndVerifyBackupJson,
  serializeBackupJson,
} from "@/lib/sim";
import type {
  BackupRestoreSummary,
  SimDatabase,
  ValidationError,
} from "@/lib/sim";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  RotateCcw,
  Upload,
} from "lucide-react";

interface BackupExportTabProps {
  db: SimDatabase;
  onRestoreDb: (next: SimDatabase, feedbackMessage: string) => void;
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

export default function BackupExportTab({
  db,
  onRestoreDb,
}: BackupExportTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [restoreErrors, setRestoreErrors] = useState<ValidationError[]>([]);
  const [restoreWarnings, setRestoreWarnings] = useState<string[]>([]);
  const [restoreSummary, setRestoreSummary] =
    useState<BackupRestoreSummary | null>(null);

  const envelopePreview = createBackupEnvelope(db);

  const handleDownloadBackupJson = () => {
    const json = serializeBackupJson(db);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadFile(
      `fajartrans-backup-${stamp}.json`,
      json,
      "application/json;charset=utf-8;"
    );
  };

  const handleUploadBackup = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setRestoreErrors([]);
    setRestoreWarnings([]);
    setRestoreSummary(null);

    try {
      const text = await file.text();
      const result = parseAndVerifyBackupJson(text);
      if (!result.ok) {
        setRestoreErrors(result.errors);
        return;
      }
      setRestoreWarnings(result.warnings ?? []);
      setRestoreSummary(result.data.summary);
      onRestoreDb(
        result.data.db,
        `Cadangan '${file.name}' dipulihkan (${result.data.summary.recordCounts.transaksi} transaksi).`
      );
    } catch {
      setRestoreErrors([
        {
          field: "file",
          code: "INVALID_FORMAT",
          message: "Gagal membaca berkas cadangan.",
        },
      ]);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleResetSeed = () => {
    setRestoreErrors([]);
    setRestoreWarnings([]);
    setRestoreSummary(null);
    const fresh = createInitialDatabase();
    onRestoreDb(fresh, "Data dikembalikan ke kondisi awal.");
  };

  const exportCsvTable = (
    table: "armada" | "pelanggan" | "layanan" | "transaksi" | "lokasi_gis"
  ) => {
    if (table === "armada") {
      const csv = exportTableToCsv(
        [
          "kode_armada",
          "nama_armada",
          "kategori",
          "layanan_default",
          "kapasitas_penumpang",
          "tarif_harian",
          "status_unit",
          "plat_nomor",
          "catatan",
        ],
        db.armada.map((a) => [
          a.kode_armada,
          a.nama_armada,
          a.kategori,
          a.layanan_default,
          a.kapasitas_penumpang,
          a.tarif_harian,
          a.status_unit,
          a.plat_nomor,
          a.catatan,
        ])
      );
      downloadFile("fajartrans_armada.csv", csv, "text/csv;charset=utf-8;");
      return;
    }
    if (table === "pelanggan") {
      const csv = exportTableToCsv(
        [
          "kode_pelanggan",
          "nama_inisial",
          "segmen",
          "kota_asal",
          "no_kontak_anonim",
          "tanggal_daftar",
        ],
        db.pelanggan.map((p) => [
          p.kode_pelanggan,
          p.nama_inisial,
          p.segmen,
          p.kota_asal,
          p.no_kontak_anonim,
          p.tanggal_daftar,
        ])
      );
      downloadFile("fajartrans_pelanggan.csv", csv, "text/csv;charset=utf-8;");
      return;
    }
    if (table === "layanan") {
      const csv = exportTableToCsv(
        ["kode_layanan", "nama_layanan", "biaya_supir_harian", "deskripsi"],
        db.layanan.map((l) => [
          l.kode_layanan,
          l.nama_layanan,
          l.biaya_supir_harian,
          l.deskripsi,
        ])
      );
      downloadFile("fajartrans_layanan.csv", csv, "text/csv;charset=utf-8;");
      return;
    }
    if (table === "transaksi") {
      const csv = exportTableToCsv(
        [
          "kode_transaksi",
          "tanggal_pesan",
          "tanggal_mulai",
          "tanggal_selesai",
          "durasi_hari",
          "kode_pelanggan",
          "kode_armada",
          "kode_layanan",
          "tarif_harian_snapshot",
          "biaya_tambahan",
          "diskon_persen",
          "subtotal",
          "nominal_diskon",
          "total_biaya",
          "status_transaksi",
          "status_pembayaran",
          "tujuan_wisata",
          "catatan",
        ],
        db.transaksi.map((t) => [
          t.kode_transaksi,
          t.tanggal_pesan,
          t.tanggal_mulai,
          t.tanggal_selesai,
          t.durasi_hari,
          t.kode_pelanggan,
          t.kode_armada,
          t.kode_layanan,
          t.tarif_harian_snapshot,
          t.biaya_tambahan,
          t.diskon_persen,
          t.subtotal,
          t.nominal_diskon,
          t.total_biaya,
          t.status_transaksi,
          t.status_pembayaran,
          t.tujuan_wisata,
          t.catatan,
        ])
      );
      downloadFile(
        "fajartrans_transaksi.csv",
        csv,
        "text/csv;charset=utf-8;"
      );
      return;
    }
    const csv = exportTableToCsv(
      [
        "kode_lokasi",
        "nama_lokasi",
        "kategori",
        "alamat",
        "latitude",
        "longitude",
        "tautan_maps",
        "kegunaan_operasional",
      ],
      db.lokasi_gis.map((g) => [
        g.kode_lokasi,
        g.nama_lokasi,
        g.kategori,
        g.alamat,
        g.latitude,
        g.longitude,
        g.tautan_maps,
        g.kegunaan_operasional,
      ])
    );
    downloadFile("fajartrans_lokasi.csv", csv, "text/csv;charset=utf-8;");
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Unduh Cadangan */}
        <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">
              Cadangan Penuh (JSON)
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Menyimpan seluruh 5 tabel beserta checksum verifikasi.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-lg bg-neutral-50 border border-neutral-200/80 p-3">
              <p className="text-[11px] text-neutral-500">Armada</p>
              <p className="font-semibold text-neutral-900 text-base tabular-nums mt-0.5">
                {envelopePreview.recordCounts.armada}
              </p>
            </div>
            <div className="rounded-lg bg-neutral-50 border border-neutral-200/80 p-3">
              <p className="text-[11px] text-neutral-500">Pelanggan</p>
              <p className="font-semibold text-neutral-900 text-base tabular-nums mt-0.5">
                {envelopePreview.recordCounts.pelanggan}
              </p>
            </div>
            <div className="rounded-lg bg-neutral-50 border border-neutral-200/80 p-3">
              <p className="text-[11px] text-neutral-500">Transaksi</p>
              <p className="font-semibold text-neutral-900 text-base tabular-nums mt-0.5">
                {envelopePreview.recordCounts.transaksi}
              </p>
            </div>
          </div>

          <div className="rounded-lg bg-neutral-50 border border-neutral-200/80 px-3 py-2 text-xs font-mono text-neutral-600 flex items-center justify-between">
            <span>Checksum FNV-1a</span>
            <span className="font-semibold text-neutral-900">
              {envelopePreview.checksum}
            </span>
          </div>

          <button
            type="button"
            onClick={handleDownloadBackupJson}
            className="w-full h-9 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Unduh Cadangan (.json)
          </button>
        </div>

        {/* Pulihkan Cadangan */}
        <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-neutral-900">
              Pulihkan Data (Restore)
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Unggah berkas JSON untuk memeriksa integritas dan memulihkan data.
            </p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleUploadBackup}
            className="hidden"
          />

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-9 px-4 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Pilih Berkas JSON
            </button>
            <button
              type="button"
              onClick={handleResetSeed}
              className="h-9 px-4 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Data Awal
            </button>
          </div>

          {restoreErrors.length > 0 && (
            <div className="rounded-lg bg-red-50 border border-red-200 p-3.5 text-xs text-red-800 space-y-1">
              <p className="font-medium flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-red-600" />
                Pemulihan ditolak
              </p>
              <ul className="list-disc pl-5 space-y-0.5">
                {restoreErrors.map((e, i) => (
                  <li key={i}>
                    <span className="font-mono font-medium">[{e.code}]</span>{" "}
                    {e.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {restoreWarnings.length > 0 && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-800">
              {restoreWarnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </div>
          )}

          {restoreSummary && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3.5 text-xs text-emerald-900 space-y-1">
              <p className="font-medium flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Cadangan terverifikasi &amp; dipulihkan
              </p>
              <p>
                {restoreSummary.recordCounts.armada} armada,{" "}
                {restoreSummary.recordCounts.pelanggan} pelanggan,{" "}
                {restoreSummary.recordCounts.transaksi} transaksi (
                {formatRupiahSim(restoreSummary.totalRevenue)}).
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Ekspor CSV per Tabel */}
      <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-3.5">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900">
            Ekspor CSV (Excel / Spreadsheet)
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Unduh masing-masing tabel dalam format CSV UTF-8.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {[
            { id: "armada" as const, label: "Armada", count: db.armada.length },
            {
              id: "pelanggan" as const,
              label: "Pelanggan",
              count: db.pelanggan.length,
            },
            {
              id: "layanan" as const,
              label: "Layanan",
              count: db.layanan.length,
            },
            {
              id: "transaksi" as const,
              label: "Transaksi",
              count: db.transaksi.length,
            },
            {
              id: "lokasi_gis" as const,
              label: "Lokasi",
              count: db.lokasi_gis.length,
            },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => exportCsvTable(item.id)}
              className="rounded-lg border border-neutral-200 hover:border-neutral-400 hover:bg-neutral-50 p-3 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-neutral-900">
                  {item.label}
                </span>
                <Download className="w-3.5 h-3.5 text-neutral-400" />
              </div>
              <p className="text-[11px] text-neutral-500 mt-0.5 tabular-nums">
                {item.count} baris
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
