"use client";

import {
  buildDashboardSummary,
  formatBulanId,
  formatRupiah,
  formatTanggalId,
  getTodayWib,
} from "@/lib/sim";
import type { RentalData, SewaItem, SewaStatus } from "@/lib/sim";
import {
  CalendarClock,
  Car,
  CheckCircle2,
  Download,
  FileText,
  Play,
  Plus,
  Wallet,
} from "lucide-react";

interface BerandaSectionProps {
  data: RentalData;
  busy: boolean;
  onOpenNewSewa: () => void;
  onGoToTab: (
    tab: "beranda" | "sewa" | "kontrak" | "armada" | "rekap"
  ) => void;
  onQuickStatus: (sewaId: string, status: SewaStatus) => void;
  onQuickPayFull: (sewa: SewaItem) => void;
  onImportCatalog: () => void;
}

export default function BerandaSection({
  data,
  busy,
  onOpenNewSewa,
  onGoToTab,
  onQuickStatus,
  onQuickPayFull,
  onImportCatalog,
}: BerandaSectionProps) {
  const todayIso = getTodayWib();
  const summary = buildDashboardSummary(data, todayIso);
  const isCompletelyEmpty =
    data.armada.length === 0 &&
    data.sewa.length === 0 &&
    (data.kontrak ?? []).length === 0;

  const armadaSubtext = (() => {
    const parts: string[] = [];
    if (summary.unitKontrak > 0) parts.push(`${summary.unitKontrak} kontrak`);
    if (summary.armadaServis > 0) parts.push(`${summary.armadaServis} servis`);
    return parts.length > 0 ? parts.join(" · ") : "Siap disewakan";
  })();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#181A17] tracking-tight">
            Beranda Operasional
          </h1>
          <p className="text-sm text-[#5C615A] mt-0.5">
            {formatTanggalId(todayIso)} &middot; Ringkasan kondisi hari ini
          </p>
        </div>
        <button
          type="button"
          onClick={
            data.armada.length === 0 ? () => onGoToTab("armada") : onOpenNewSewa
          }
          className="self-start sm:self-auto h-10 px-4 rounded-xl bg-[#181A17] hover:bg-[#2C2F2A] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          {data.armada.length === 0 ? "Tambah Mobil Dulu" : "Catat Sewa"}
        </button>
      </div>

      {/* 4 Ringkasan Utama */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-[#E5E7E3] p-4">
          <p className="text-xs text-[#5C615A]">Sedang Jalan</p>
          <p className="text-2xl font-semibold text-[#181A17] tabular-nums mt-1.5">
            {summary.sedangJalan}
          </p>
          <p className="text-xs text-[#6B7068] mt-1">
            {summary.unitKontrak > 0
              ? `+ ${summary.unitKontrak} unit kontrak`
              : summary.sedangJalan === 0
              ? "Belum ada mobil keluar"
              : "Unit dipakai penyewa"}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7E3] p-4">
          <p className="text-xs text-[#5C615A]">Mobil Siap</p>
          <p className="text-2xl font-semibold text-[#181A17] tabular-nums mt-1.5">
            {summary.armadaSiap}
            <span className="text-sm font-normal text-[#6B7068]">
              {" "}
              / {summary.totalArmada}
            </span>
          </p>
          <p className="text-xs text-[#6B7068] mt-1">{armadaSubtext}</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7E3] p-4">
          <p className="text-xs text-[#5C615A]">Belum Lunas</p>
          <p className="text-2xl font-semibold text-[#181A17] tabular-nums mt-1.5">
            {formatRupiah(summary.belumLunasNominal)}
          </p>
          <p className="text-xs text-[#6B7068] mt-1">
            {summary.belumLunasJumlah} sewa menunggu bayar
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E5E7E3] p-4">
          <p className="text-xs text-[#5C615A]">
            Uang Masuk ({formatBulanId(summary.bulanIniKey).split(" ")[0]})
          </p>
          <p className="text-2xl font-semibold text-[#181A17] tabular-nums mt-1.5">
            {formatRupiah(summary.uangMasukBulanIni)}
          </p>
          <p className="text-xs text-[#6B7068] mt-1">
            {summary.sewaBulanIni} sewa harian bulan ini
          </p>
        </div>
      </div>

      {/* Onboarding saat semua data masih 0 */}
      {isCompletelyEmpty && (
        <section className="bg-white rounded-2xl border border-[#E5E7E3] p-6">
          <h2 className="text-base font-semibold text-[#181A17]">
            Siap dipakai dari nol
          </h2>
          <p className="text-sm text-[#5C615A] mt-1 max-w-xl leading-relaxed">
            Semua data masih kosong. Untuk mulai mencatat operasional Fajar
            Trans, masukkan daftar mobil terlebih dahulu lalu catat sewa harian
            atau unit yang masuk kontrak.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onGoToTab("armada")}
              className="h-10 px-4 rounded-xl bg-[#181A17] hover:bg-[#2C2F2A] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Car className="w-4 h-4" />
              Tambah Mobil Manual
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onImportCatalog}
              className="h-10 px-4 rounded-xl border border-[#D6D9D3] bg-white hover:bg-[#F6F7F5] text-[#181A17] text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#C97A00]" />
              Impor Katalog (11 Mobil)
            </button>
          </div>
        </section>
      )}

      {/* Panel kerja harian */}
      {!isCompletelyEmpty && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Jadwal Berjalan & Terdekat */}
            <section className="bg-white rounded-2xl border border-[#E5E7E3] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#ECEEE9] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-[#C97A00]" />
                  <h2 className="text-sm font-semibold text-[#181A17]">
                    Jadwal Aktif &amp; 7 Hari Ke Depan (
                    {summary.jadwalTerdekat.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onGoToTab("sewa")}
                  className="text-xs font-medium text-[#5C615A] hover:text-[#181A17] cursor-pointer"
                >
                  Lihat semua
                </button>
              </div>

              {summary.jadwalTerdekat.length === 0 ? (
                <div className="p-6 text-sm text-[#6B7068]">
                  Tidak ada mobil sewa harian yang sedang jalan atau booking
                  dalam 7 hari ke depan.
                </div>
              ) : (
                <div className="divide-y divide-[#ECEEE9]">
                  {summary.jadwalTerdekat.slice(0, 6).map((item) => {
                    const isReturnToday =
                      item.status === "Berjalan" &&
                      item.tanggalSelesai <= todayIso;
                    return (
                      <div
                        key={item.id}
                        className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-[#181A17] truncate">
                              {item.namaPenyewa}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                item.status === "Berjalan"
                                  ? "bg-sky-50 text-sky-700"
                                  : "bg-amber-50 text-amber-800"
                              }`}
                            >
                              {item.status === "Berjalan"
                                ? "Sedang Jalan"
                                : "Booking"}
                            </span>
                            {isReturnToday && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-red-50 text-red-700">
                                Pulang hari ini
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#5C615A] mt-1">
                            {item.namaArmada}
                            {item.platNomor ? ` (${item.platNomor})` : ""}{" "}
                            &middot; {formatTanggalId(item.tanggalMulai)} (
                            {item.jamMulai}) –{" "}
                            {formatTanggalId(item.tanggalSelesai)} (
                            {item.jamSelesai})
                          </p>
                        </div>
                        <div className="shrink-0">
                          {item.status === "Booking" ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onQuickStatus(item.id, "Berjalan")}
                              className="h-8 px-3 rounded-lg bg-[#181A17] hover:bg-[#2C2F2A] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <Play className="w-3 h-3" />
                              Mulai Sewa
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onQuickStatus(item.id, "Selesai")}
                              className="h-8 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Selesai
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Tagihan Belum Lunas */}
            <section className="bg-white rounded-2xl border border-[#E5E7E3] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#ECEEE9] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#C97A00]" />
                  <h2 className="text-sm font-semibold text-[#181A17]">
                    Tagihan Belum Lunas ({summary.tagihanAktif.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onGoToTab("sewa")}
                  className="text-xs font-medium text-[#5C615A] hover:text-[#181A17] cursor-pointer"
                >
                  Kelola
                </button>
              </div>

              {summary.tagihanAktif.length === 0 ? (
                <div className="p-6 text-sm text-[#6B7068]">
                  Tidak ada sisa tagihan. Semua sewa harian sudah lunas.
                </div>
              ) : (
                <div className="divide-y divide-[#ECEEE9]">
                  {summary.tagihanAktif.slice(0, 6).map((item) => (
                    <div
                      key={item.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#181A17] truncate">
                          {item.namaPenyewa}
                        </p>
                        <p className="text-xs text-[#5C615A] mt-0.5">
                          {item.namaArmada} &middot;{" "}
                          {formatTanggalId(item.tanggalMulai)} ({item.jamMulai})
                        </p>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="text-left sm:text-right">
                          <p className="text-sm font-semibold text-[#181A17] tabular-nums">
                            {formatRupiah(item.sisaTagihan)}
                          </p>
                          <p className="text-[11px] text-amber-700">
                            {item.statusBayar === "DP"
                              ? `Sudah DP ${formatRupiah(item.jumlahBayar)}`
                              : "Belum dibayar"}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => onQuickPayFull(item)}
                          className="h-8 px-3 rounded-lg border border-[#D6D9D3] bg-white hover:bg-[#F6F7F5] text-[#181A17] text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          Lunasi
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Ringkasan Unit Masuk Kontrak (muncul jika ada kontrak aktif) */}
          {summary.kontrakAktifList.length > 0 && (
            <section className="bg-white rounded-2xl border border-[#E5E7E3] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#ECEEE9] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-violet-700" />
                  <h2 className="text-sm font-semibold text-[#181A17]">
                    Unit Masuk Kontrak ({summary.kontrakAktifList.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onGoToTab("kontrak")}
                  className="text-xs font-medium text-[#5C615A] hover:text-[#181A17] cursor-pointer"
                >
                  Kelola kontrak
                </button>
              </div>
              <div className="divide-y divide-[#ECEEE9]">
                {summary.kontrakAktifList.map((k) => (
                  <div
                    key={k.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#181A17]">
                        {k.namaArmada}
                        {k.platNomor ? ` (${k.platNomor})` : ""} &middot;{" "}
                        <span className="font-normal text-[#5C615A]">
                          {k.namaPihak}
                        </span>
                      </p>
                      <p className="text-xs text-[#6B7068]">
                        s.d. {formatTanggalId(k.tanggalSelesai)} (
                        {k.durasiBulan} bln)
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {k.sisaHari <= 14 && (
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-red-50 text-red-700">
                          {k.sisaHari < 0
                            ? "Lewat tempo"
                            : `Sisa ${k.sisaHari} hr`}
                        </span>
                      )}
                      <span className="text-xs font-medium text-[#181A17] tabular-nums">
                        {formatRupiah(k.tarifBulanan)}/bln
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
