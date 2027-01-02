"use client";

import { useMemo, useState } from "react";
import {
  buildSewaInvoiceModel,
  createDefaultInvoiceSettings,
} from "@/lib/admin";
import type {
  ArmadaItem,
  InvoiceSettings,
  InvoiceSettingsInput,
  SewaItem,
} from "@/lib/admin";
import InvoicePreviewModal from "./InvoicePreviewModal";
import { Building2, FileText, Landmark, Save, Signature } from "lucide-react";

interface PengaturanSectionProps {
  settings: InvoiceSettings;
  busy: boolean;
  onSaveSettings: (
    input: InvoiceSettingsInput
  ) => Promise<{ ok: boolean; error?: string }>;
}

const INPUT_CLS =
  "w-full h-10 rounded-xl border border-[#D8D4CA] bg-white px-3 text-sm text-[#1A1916] placeholder:text-[#9D9A90] focus:border-[#C27200] focus:outline-none";

const TEXTAREA_CLS =
  "w-full rounded-xl border border-[#D8D4CA] bg-white px-3 py-2.5 text-sm text-[#1A1916] placeholder:text-[#9D9A90] focus:border-[#C27200] focus:outline-none";

export default function PengaturanSection({
  settings,
  busy,
  onSaveSettings,
}: PengaturanSectionProps) {
  const [form, setForm] = useState<InvoiceSettingsInput>({
    companyName: settings.companyName,
    companyTagline: settings.companyTagline,
    companyAddress: settings.companyAddress,
    companyPhone: settings.companyPhone,
    companyEmail: settings.companyEmail,
    companyNpwp: settings.companyNpwp,
    bankName: settings.bankName,
    bankAccountNumber: settings.bankAccountNumber,
    bankAccountHolder: settings.bankAccountHolder,
    signerName: settings.signerName,
    signerTitle: settings.signerTitle,
    invoiceNotes: settings.invoiceNotes,
    paymentTerms: settings.paymentTerms,
  });
  const [error, setError] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);

  const sampleInvoiceModel = useMemo(() => {
    const defaults = createDefaultInvoiceSettings();
    const previewSettings: InvoiceSettings = {
      companyName: (form.companyName || "").trim() || defaults.companyName,
      companyTagline: (form.companyTagline ?? "").trim(),
      companyAddress:
        (form.companyAddress ?? "").trim() || defaults.companyAddress,
      companyPhone: (form.companyPhone ?? "").trim() || defaults.companyPhone,
      companyEmail: (form.companyEmail ?? "").trim() || defaults.companyEmail,
      companyNpwp: (form.companyNpwp ?? "").trim(),
      bankName: (form.bankName ?? "").trim(),
      bankAccountNumber: (form.bankAccountNumber ?? "").trim(),
      bankAccountHolder: (form.bankAccountHolder ?? "").trim(),
      signerName: (form.signerName ?? "").trim() || defaults.signerName,
      signerTitle: (form.signerTitle ?? "").trim() || defaults.signerTitle,
      invoiceNotes: (form.invoiceNotes ?? "").trim(),
      paymentTerms: (form.paymentTerms ?? "").trim(),
      updatedAt: settings.updatedAt,
    };

    const sampleArmada: ArmadaItem = {
      id: "ARM-00",
      nama: "Innova Reborn AT",
      platNomor: "AE xxxx XX",
      warna: "Hitam",
      kategori: "MPV",
      tipeDefault: "Lepas Kunci",
      tarifHarian: 600000,
      kondisi: "Siap",
      catatan: "",
      createdAt: settings.updatedAt,
    };

    const sampleSewa: SewaItem = {
      id: "CONTOH-001",
      armadaId: sampleArmada.id,
      namaPenyewa: "Nama Penyewa",
      instansiPenyewa: "Nama Instansi / Perusahaan",
      alamatPenyewa: "Alamat Pelanggan / Kantor, Madiun",
      noWa: "08xx-xxxx-xxxx",
      tanggalMulai: "2027-01-01",
      jamMulai: "08:00",
      tanggalSelesai: "2027-01-03",
      jamSelesai: "08:00",
      durasiHari: 2,
      tipeSewa: "Lepas Kunci",
      tarifHarian: 600000,
      biayaTambahan: 0,
      keteranganTambahan: "",
      diskonNominal: 0,
      totalBiaya: 1200000,
      jumlahBayar: 1200000,
      metodeBayar: "Transfer Bank",
      status: "Selesai",
      tujuan: "Dalam / Luar Kota",
      catatan: "Pratinjau tata letak kop & rekening (bukan data transaksi).",
      createdAt: settings.updatedAt,
      updatedAt: settings.updatedAt,
    };

    return buildSewaInvoiceModel(sampleSewa, sampleArmada, previewSettings);
  }, [form, settings.updatedAt]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const res = await onSaveSettings(form);
    if (!res.ok) {
      setError(res.error ?? "Gagal menyimpan pengaturan invoice.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1A1916] tracking-tight">
            Pengaturan Invoice &amp; Rekening
          </h1>
          <p className="text-sm text-[#615F58] mt-0.5">
            Data kop surat, rekening bank, dan tanda tangan ini otomatis muncul
            di setiap file PDF Invoice resmi untuk pelanggan maupun instansi
            kantor.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="self-start sm:self-auto h-10 px-4 rounded-xl border border-[#D8D4CA] bg-white hover:bg-[#F7F6F2] text-[#1A1916] text-sm font-medium inline-flex items-center gap-2 shrink-0 cursor-pointer"
        >
          <FileText className="w-4 h-4 text-[#C27200]" />
          Lihat Contoh Tampilan PDF
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Identitas Perusahaan */}
        <section className="bg-white rounded-2xl border border-[#E6E3DC] p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#EEECE6]">
            <Building2 className="w-4 h-4 text-[#C27200]" />
            <h2 className="text-sm font-semibold text-[#1A1916]">
              Kop &amp; Identitas Usaha
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#373631] mb-1.5">
                Nama Usaha / Perusahaan *
              </label>
              <input
                type="text"
                required
                value={form.companyName}
                onChange={(e) =>
                  setForm({ ...form, companyName: e.target.value })
                }
                placeholder="Fajar Trans Madiun"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#373631] mb-1.5">
                Tagline / Bidang Usaha
              </label>
              <input
                type="text"
                value={form.companyTagline ?? ""}
                onChange={(e) =>
                  setForm({ ...form, companyTagline: e.target.value })
                }
                placeholder="Rental Mobil, Paket Wisata & Transportasi Korporat"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#373631] mb-1.5">
                Nomor Telepon / WhatsApp
              </label>
              <input
                type="text"
                value={form.companyPhone ?? ""}
                onChange={(e) =>
                  setForm({ ...form, companyPhone: e.target.value })
                }
                placeholder="0897-7312-135"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#373631] mb-1.5">
                Email Resmi
              </label>
              <input
                type="email"
                value={form.companyEmail ?? ""}
                onChange={(e) =>
                  setForm({ ...form, companyEmail: e.target.value })
                }
                placeholder="Fajartric@gmail.com"
                className={INPUT_CLS}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#373631] mb-1.5">
                Alamat Kantor / Garasi
              </label>
              <textarea
                rows={2}
                value={form.companyAddress ?? ""}
                onChange={(e) =>
                  setForm({ ...form, companyAddress: e.target.value })
                }
                className={TEXTAREA_CLS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#373631] mb-1.5">
                NPWP (opsional, untuk instansi/kantor)
              </label>
              <input
                type="text"
                value={form.companyNpwp ?? ""}
                onChange={(e) =>
                  setForm({ ...form, companyNpwp: e.target.value })
                }
                placeholder="Contoh: 00.000.000.0-000.000"
                className={INPUT_CLS}
              />
            </div>
          </div>
        </section>

        {/* Rekening Pembayaran */}
        <section className="bg-white rounded-2xl border border-[#E6E3DC] p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#EEECE6]">
            <Landmark className="w-4 h-4 text-[#C27200]" />
            <h2 className="text-sm font-semibold text-[#1A1916]">
              Rekening Pembayaran Resmi
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#373631] mb-1.5">
                Nama Bank
              </label>
              <input
                type="text"
                value={form.bankName ?? ""}
                onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                placeholder="Misal: Bank BCA / BRI / Mandiri"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#373631] mb-1.5">
                Nomor Rekening
              </label>
              <input
                type="text"
                value={form.bankAccountNumber ?? ""}
                onChange={(e) =>
                  setForm({ ...form, bankAccountNumber: e.target.value })
                }
                placeholder="Contoh: 1770xxxxxx"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#373631] mb-1.5">
                Atas Nama Rekening
              </label>
              <input
                type="text"
                value={form.bankAccountHolder ?? ""}
                onChange={(e) =>
                  setForm({ ...form, bankAccountHolder: e.target.value })
                }
                placeholder="Nama pemilik rekening"
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#373631] mb-1.5">
              Ketentuan Pembayaran di Bawah Invoice
            </label>
            <textarea
              rows={2}
              value={form.paymentTerms ?? ""}
              onChange={(e) =>
                setForm({ ...form, paymentTerms: e.target.value })
              }
              className={TEXTAREA_CLS}
            />
          </div>
        </section>

        {/* Penandatangan & Catatan Penutup */}
        <section className="bg-white rounded-2xl border border-[#E6E3DC] p-5 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#EEECE6]">
            <Signature className="w-4 h-4 text-[#C27200]" />
            <h2 className="text-sm font-semibold text-[#1A1916]">
              Penandatangan &amp; Catatan Kaki Invoice
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#373631] mb-1.5">
                Nama Penandatangan
              </label>
              <input
                type="text"
                value={form.signerName ?? ""}
                onChange={(e) =>
                  setForm({ ...form, signerName: e.target.value })
                }
                placeholder="Fajar Trans Madiun"
                className={INPUT_CLS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#373631] mb-1.5">
                Jabatan
              </label>
              <input
                type="text"
                value={form.signerTitle ?? ""}
                onChange={(e) =>
                  setForm({ ...form, signerTitle: e.target.value })
                }
                placeholder="Owner / Pimpinan"
                className={INPUT_CLS}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#373631] mb-1.5">
              Pesan Penutup Invoice
            </label>
            <textarea
              rows={2}
              value={form.invoiceNotes ?? ""}
              onChange={(e) =>
                setForm({ ...form, invoiceNotes: e.target.value })
              }
              className={TEXTAREA_CLS}
            />
          </div>
        </section>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
            {error}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="h-11 px-5 rounded-xl border border-[#D8D4CA] bg-white hover:bg-[#F7F6F2] text-[#1A1916] text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#C27200]" />
            Lihat Contoh Tampilan PDF
          </button>

          <button
            type="submit"
            disabled={busy}
            className="h-11 px-6 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4 text-[#F0A500]" />
            {busy ? "Menyimpan..." : "Simpan Pengaturan Invoice"}
          </button>
        </div>
      </form>

      {previewOpen && (
        <InvoicePreviewModal
          model={sampleInvoiceModel}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}
