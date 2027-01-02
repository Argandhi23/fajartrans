"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { formatRupiah } from "@/lib/admin";
import type { InvoiceDocumentModel } from "@/lib/admin";
import { downloadInvoicePdf, shareInvoicePdf } from "@/lib/admin/invoice-pdf";
import {
  CheckCircle2,
  Download,
  Printer,
  Settings2,
  Share2,
  X,
} from "lucide-react";

interface InvoicePreviewModalProps {
  model: InvoiceDocumentModel;
  onClose: () => void;
  onOpenSettings?: () => void;
}

export default function InvoicePreviewModal({
  model,
  onClose,
  onOpenSettings,
}: InvoicePreviewModalProps) {
  const [busyAction, setBusyAction] = useState<"download" | "share" | null>(
    null
  );
  const [feedback, setFeedback] = useState<string>("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleDownload = async () => {
    setBusyAction("download");
    setFeedback("");
    try {
      await downloadInvoicePdf(model);
      setFeedback(`File ${model.filename} berhasil diunduh.`);
    } catch {
      setFeedback("Gagal membuat PDF. Coba gunakan tombol Cetak A4.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async () => {
    setBusyAction("share");
    setFeedback("");
    try {
      const outcome = await shareInvoicePdf(model);
      if (outcome === "shared") {
        setFeedback("File PDF berhasil dibagikan.");
      } else if (outcome === "downloaded") {
        setFeedback(
          `Perangkat ini mengunduh ${model.filename} untuk dikirim manual ke WhatsApp.`
        );
      }
    } catch {
      setFeedback("Gagal membagikan PDF. Silakan unduh PDF secara manual.");
    } finally {
      setBusyAction(null);
    }
  };

  const hasBankInfo = Boolean(
    model.settings.bankName || model.settings.bankAccountNumber
  );

  const statusText =
    model.statusBayar === "Lunas"
      ? "LUNAS"
      : model.statusBayar === "DP"
        ? "DP / SEBAGIAN"
        : model.statusBayar === "Batal"
          ? "DIBATALKAN"
          : "BELUM LUNAS";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Pratinjau Invoice ${model.kodeNota}`}
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-0 sm:p-4 overflow-y-auto print:static print:inset-auto print:bg-white print:p-0 print:overflow-visible"
    >
      <div className="w-full max-w-[840px] my-0 sm:my-4 bg-neutral-100 sm:rounded-xl border border-neutral-300 shadow-2xl overflow-hidden print:max-w-none print:my-0 print:bg-white print:rounded-none print:border-0 print:shadow-none">
        {/* Toolbar Modal (tersembunyi saat print) */}
        <div className="no-print sticky top-0 z-20 bg-white border-b border-neutral-200 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div>
            <h2 className="text-sm sm:text-base font-semibold text-neutral-900">
              Pratinjau Invoice Resmi &middot; {model.kodeNota}
            </h2>
            <p className="text-xs text-neutral-500">
              {model.tanggalTerbit}, {model.jamTerbit}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!hasBankInfo && onOpenSettings && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="h-9 px-3 rounded-lg border border-neutral-300 bg-neutral-50 hover:bg-neutral-100 text-xs font-medium text-neutral-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Settings2 className="w-3.5 h-3.5" />
                Isi Rekening Bank
              </button>
            )}

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleDownload}
              className="h-9 px-3.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {busyAction === "download" ? "Membuat PDF..." : "Download PDF"}
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handleShare}
              className="h-9 px-3.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-900 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              {busyAction === "share" ? "Menyiapkan..." : "Kirim PDF"}
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="h-9 px-3 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-900 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Cetak A4
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau invoice"
              className="h-9 w-9 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 text-neutral-600 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {feedback && (
          <div className="no-print bg-neutral-50 border-b border-neutral-200 px-6 py-2 text-xs text-neutral-800 flex items-center gap-2">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-neutral-700" />
            <span>{feedback}</span>
          </div>
        )}

        {/* === LEMBAR DOKUMEN A4 RESMI (MONOKROM PERUSAHAAN) === */}
        <div className="p-3 sm:p-6 print:p-0">
          <article className="bg-white border border-neutral-300 shadow-sm print:border-0 print:shadow-none text-neutral-900">
            <div className="p-6 sm:p-10 space-y-7 print:p-4">
              {/* 1. Kop Surat Perusahaan & Header Metadata Invoice */}
              <div className="flex flex-col sm:flex-row print:flex-row justify-between items-start gap-6 pb-5 border-b-[3px] border-double border-neutral-900">
                <div className="flex items-start gap-4 max-w-md">
                  <div className="relative w-14 h-14 shrink-0">
                    <Image
                      src="/logo.png"
                      alt={model.settings.companyName}
                      fill
                      sizes="56px"
                      className="object-contain"
                    />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base sm:text-lg font-bold tracking-wide text-neutral-950 uppercase">
                      {model.settings.companyName}
                    </h3>
                    {model.settings.companyTagline && (
                      <p className="text-xs text-neutral-600">
                        {model.settings.companyTagline}
                      </p>
                    )}
                    <p className="text-xs text-neutral-600 leading-relaxed">
                      {model.settings.companyAddress}
                    </p>
                    <p className="text-xs text-neutral-600">
                      Telp/WA: {model.settings.companyPhone} &nbsp;|&nbsp;
                      Email: {model.settings.companyEmail}
                      {model.settings.companyNpwp
                        ? ` | NPWP: ${model.settings.companyNpwp}`
                        : ""}
                    </p>
                  </div>
                </div>

                <div className="w-full sm:w-64 print:w-64 shrink-0">
                  <p className="text-2xl sm:text-[28px] font-bold tracking-[0.06em] text-neutral-950 sm:text-right print:text-right leading-none">
                    INVOICE
                  </p>
                  <dl className="mt-3 grid grid-cols-[96px_1fr] gap-y-1 text-xs">
                    <dt className="text-neutral-500">No. Invoice</dt>
                    <dd className="font-semibold text-neutral-950 sm:text-right print:text-right tabular-nums">
                      {model.nomorInvoice}
                    </dd>
                    <dt className="text-neutral-500">Kode Nota</dt>
                    <dd className="text-neutral-900 sm:text-right print:text-right tabular-nums">
                      {model.kodeNota}
                    </dd>
                    <dt className="text-neutral-500">Tanggal</dt>
                    <dd className="text-neutral-900 sm:text-right print:text-right">
                      {model.tanggalTerbit}
                    </dd>
                    <dt className="text-neutral-500">Jam Terbit</dt>
                    <dd className="text-neutral-900 sm:text-right print:text-right tabular-nums">
                      {model.jamTerbit}
                    </dd>
                    <dt className="text-neutral-500">Jatuh Tempo</dt>
                    <dd className="text-neutral-900 sm:text-right print:text-right">
                      {model.jatuhTempo}
                    </dd>
                    <dt className="text-neutral-500">Status</dt>
                    <dd className="font-bold text-neutral-950 sm:text-right print:text-right tracking-wide">
                      {statusText}
                    </dd>
                  </dl>
                </div>
              </div>

              {/* 2. Ditagihkan Kepada & Detail Layanan */}
              <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-8">
                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500 pb-1.5 border-b border-neutral-300">
                    Ditagihkan Kepada
                  </p>
                  <p className="text-sm sm:text-base font-bold text-neutral-950 pt-1">
                    {model.pelangganInstansi || model.pelangganNama}
                  </p>
                  {model.pelangganInstansi &&
                    model.pelangganNama !== model.pelangganInstansi && (
                      <p className="text-xs text-neutral-700">
                        Up. / Penyewa:{" "}
                        <span className="font-medium text-neutral-900">
                          {model.pelangganNama}
                        </span>
                      </p>
                    )}
                  {model.pelangganPic && (
                    <p className="text-xs text-neutral-700">
                      PIC:{" "}
                      <span className="font-medium text-neutral-900">
                        {model.pelangganPic}
                      </span>
                    </p>
                  )}
                  {model.pelangganAlamat && (
                    <p className="text-xs text-neutral-600 leading-relaxed">
                      {model.pelangganAlamat}
                    </p>
                  )}
                  {model.pelangganWa && (
                    <p className="text-xs text-neutral-600">
                      Telp / WA: {model.pelangganWa}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500 pb-1.5 border-b border-neutral-300">
                    Detail Layanan &amp; Armada
                  </p>
                  <dl className="pt-1 grid grid-cols-[96px_1fr] gap-y-1 text-xs">
                    <dt className="text-neutral-500">Unit Armada</dt>
                    <dd className="font-semibold text-neutral-950">
                      {model.armadaNama}
                      {model.armadaPlat ? ` (${model.armadaPlat})` : ""}
                    </dd>
                    <dt className="text-neutral-500">Paket</dt>
                    <dd className="text-neutral-900">{model.paketLabel}</dd>
                    <dt className="text-neutral-500">
                      {model.kind === "kontrak" ? "Mulai" : "Berangkat"}
                    </dt>
                    <dd className="text-neutral-900">{model.jadwalMulai}</dd>
                    <dt className="text-neutral-500">
                      {model.kind === "kontrak" ? "Berakhir" : "Pulang"}
                    </dt>
                    <dd className="text-neutral-900">{model.jadwalSelesai}</dd>
                    <dt className="text-neutral-500">Durasi</dt>
                    <dd className="font-medium text-neutral-950">
                      {model.durasiLabel}
                    </dd>
                    {model.tujuan && (
                      <>
                        <dt className="text-neutral-500">Tujuan</dt>
                        <dd className="text-neutral-900">{model.tujuan}</dd>
                      </>
                    )}
                  </dl>
                </div>
              </div>

              {/* 3. Tabel Rincian Biaya */}
              <div className="overflow-x-auto print:overflow-visible">
                <table className="w-full text-left text-xs sm:text-sm border-collapse">
                  <thead>
                    <tr className="bg-neutral-800 text-white text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 px-3 font-semibold w-10">No</th>
                      <th className="py-2.5 px-3 font-semibold">
                        Deskripsi Layanan
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-center">
                        Qty / Durasi
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        Harga Satuan
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        Jumlah
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-300 border-b border-neutral-300">
                    {model.items.map((item) => (
                      <tr key={item.no} className="bg-white">
                        <td className="py-3.5 px-3 text-neutral-500 align-top tabular-nums">
                          {item.no}
                        </td>
                        <td className="py-3.5 px-3 align-top">
                          <p className="font-semibold text-neutral-950">
                            {item.deskripsi}
                          </p>
                          {item.subDeskripsi && (
                            <p className="text-xs text-neutral-600 mt-0.5 leading-relaxed">
                              {item.subDeskripsi}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-3 text-center text-neutral-800 align-top whitespace-nowrap">
                          {item.qtyLabel}
                        </td>
                        <td className="py-3.5 px-3 text-right text-neutral-800 align-top tabular-nums whitespace-nowrap">
                          {formatRupiah(item.hargaSatuan)}
                        </td>
                        <td className="py-3.5 px-3 text-right font-semibold text-neutral-950 align-top tabular-nums whitespace-nowrap">
                          {formatRupiah(item.jumlah)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 4. Terbilang & Ringkasan Keuangan */}
              <div className="grid grid-cols-1 sm:grid-cols-12 print:grid-cols-12 gap-8 items-start">
                <div className="sm:col-span-7 space-y-3">
                  <div className="bg-neutral-50 border-l-2 border-neutral-900 px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-widest text-neutral-500">
                      Terbilang
                    </p>
                    <p className="text-xs sm:text-sm italic text-neutral-900 mt-1">
                      {model.terbilang}
                    </p>
                  </div>

                  {model.catatan && (
                    <div className="text-xs text-neutral-600">
                      <p className="font-semibold uppercase tracking-wider text-[10px] text-neutral-500">
                        Catatan
                      </p>
                      <p className="mt-1 leading-relaxed text-neutral-700">
                        {model.catatan}
                      </p>
                    </div>
                  )}
                </div>

                <div className="sm:col-span-5 space-y-2 text-xs sm:text-sm">
                  <div className="flex justify-between text-neutral-600">
                    <span>Subtotal</span>
                    <span className="tabular-nums text-neutral-900">
                      {formatRupiah(model.subtotal)}
                    </span>
                  </div>

                  {model.diskonNominal > 0 && (
                    <div className="flex justify-between text-neutral-600">
                      <span>Potongan / Diskon</span>
                      <span className="tabular-nums text-neutral-900">
                        - {formatRupiah(model.diskonNominal)}
                      </span>
                    </div>
                  )}

                  <div className="pt-2.5 pb-2 border-t border-b border-neutral-900 flex justify-between items-baseline">
                    <span className="font-bold text-neutral-950 tracking-wide">
                      TOTAL TAGIHAN
                    </span>
                    <span className="text-base sm:text-lg font-bold text-neutral-950 tabular-nums">
                      {formatRupiah(model.totalTagihan)}
                    </span>
                  </div>

                  <div className="flex justify-between text-xs text-neutral-600 pt-0.5">
                    <span>
                      Sudah Dibayar
                      {model.metodeBayar ? ` (${model.metodeBayar})` : ""}
                    </span>
                    <span className="tabular-nums font-medium text-neutral-900">
                      {formatRupiah(model.sudahDibayar)}
                    </span>
                  </div>

                  {model.statusBayar === "Lunas" ? (
                    <div className="mt-2 bg-neutral-100 border-y border-neutral-900 px-3 py-2 flex justify-between items-center text-neutral-950 font-bold text-xs tracking-wide">
                      <span>STATUS PEMBAYARAN</span>
                      <span>LUNAS</span>
                    </div>
                  ) : model.statusBayar === "Batal" ? (
                    <div className="mt-2 bg-neutral-100 border-y border-neutral-400 px-3 py-2 flex justify-between items-center text-neutral-700 font-bold text-xs tracking-wide">
                      <span>STATUS</span>
                      <span>DIBATALKAN</span>
                    </div>
                  ) : (
                    <div className="mt-2 bg-neutral-100 border-y border-neutral-900 px-3 py-2 flex justify-between items-center text-neutral-950 font-bold text-xs tracking-wide">
                      <span>SISA TAGIHAN</span>
                      <span className="tabular-nums text-sm">
                        {formatRupiah(model.sisaTagihan)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* 5. Informasi Pembayaran & Kolom Tanda Tangan */}
              <div className="pt-6 border-t border-neutral-300 grid grid-cols-1 sm:grid-cols-12 print:grid-cols-12 gap-8 items-end">
                <div className="sm:col-span-7 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-neutral-500">
                    Informasi Pembayaran
                  </p>
                  {hasBankInfo ? (
                    <div className="text-xs space-y-0.5 text-neutral-800">
                      <p className="font-semibold text-neutral-950">
                        {model.settings.bankName || "Transfer Bank"} &nbsp;|&nbsp;
                        No. Rek:{" "}
                        <span className="tabular-nums">
                          {model.settings.bankAccountNumber || "-"}
                        </span>
                      </p>
                      {model.settings.bankAccountHolder && (
                        <p className="text-neutral-700">
                          Atas Nama: {model.settings.bankAccountHolder}
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-neutral-500">
                      Rekening bank belum diatur (dapat diisi melalui menu
                      Pengaturan Invoice).
                    </p>
                  )}
                  {model.settings.paymentTerms && (
                    <p className="text-[11px] text-neutral-600 leading-relaxed pt-1">
                      {model.settings.paymentTerms}
                    </p>
                  )}
                  {model.settings.invoiceNotes && (
                    <p className="text-[11px] italic text-neutral-500 leading-relaxed">
                      {model.settings.invoiceNotes}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-5 text-center sm:text-right print:text-right">
                  <div className="inline-flex flex-col items-center min-w-[200px]">
                    <p className="text-xs text-neutral-700">
                      Madiun, {model.tanggalTerbit}
                    </p>
                    <p className="text-xs font-semibold text-neutral-950 mt-0.5">
                      Hormat Kami,
                    </p>

                    <div className="h-16 flex items-center justify-center">
                      {model.statusBayar === "Lunas" && (
                        <div className="border-2 border-double border-neutral-900 px-5 py-1 text-neutral-950 text-xs font-bold tracking-[0.25em] uppercase">
                          LUNAS
                        </div>
                      )}
                    </div>

                    <div className="w-44 border-b border-neutral-700" />
                    <p className="text-xs sm:text-sm font-bold text-neutral-950 mt-1.5">
                      {model.settings.signerName}
                    </p>
                    <p className="text-xs text-neutral-600">
                      {model.settings.signerTitle}
                    </p>
                  </div>
                </div>
              </div>

              {/* 6. Baris Kaki Dokumen */}
              <div className="pt-4 border-t border-neutral-200 text-center text-[10px] text-neutral-400">
                Dokumen tagihan resmi diterbitkan oleh{" "}
                {model.settings.companyName} &nbsp;|&nbsp; No.{" "}
                {model.nomorInvoice} &nbsp;|&nbsp; Terbit {model.tanggalTerbit}{" "}
                {model.jamTerbit}
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
