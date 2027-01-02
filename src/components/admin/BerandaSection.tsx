"use client";

import {
  buildDashboardSummary,
  formatBulanId,
  formatRupiah,
  formatTanggalId,
  getTodayWib,
} from "@/lib/admin";
import type { RentalData, SewaItem, SewaStatus } from "@/lib/admin";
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
    tab: "beranda" | "sewa" | "kontrak" | "armada" | "rekap" | "pengaturan"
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
  const hasNoArmada = data.armada.length === 0;
  const hasNoTransactions =
    data.sewa.length === 0 && (data.kontrak ?? []).length === 0;

  const armadaSubtext = (() => {
    const parts: string[] = [];
    if (summary.unitKontrak > 0) parts.push(`${summary.unitKontrak} kontrak`);
    if (summary.armadaServis > 0) parts.push(`${summary.armadaServis} servis`);
    return parts.length > 0 ? parts.join(" · ") : "Siap disewakan";
  })();

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1A1916] tracking-tight">
            Beranda Operasional
          </h1>
          <p className="text-sm text-[#615F58] mt-0.5">
            {formatTanggalId(todayIso)} &middot; Ringkasan kondisi hari ini
          </p>
        </div>
        <button
          type="button"
          onClick={
            data.armada.length === 0 ? () => onGoToTab("armada") : onOpenNewSewa
          }
          className="self-start sm:self-auto h-10 px-4 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#F0A500]" />
          {data.armada.length === 0 ? "Tambah Mobil Dulu" : "Catat Sewa"}
        </button>
      </div>

      {/* 4 Ringkasan Utama */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-[#E6E3DC] p-4">
          <p className="text-xs text-[#615F58]">Sedang Jalan</p>
          <p className="text-2xl font-semibold text-[#1A1916] tabular-nums mt-1.5">
            {summary.sedangJalan}
          </p>
          <p className="text-xs text-[#7A786F] mt-1">
            {summary.unitKontrak > 0
              ? `+ ${summary.unitKontrak} unit kontrak`
              : summary.sedangJalan === 0
                ? "Belum ada mobil keluar"
                : "Unit dipakai penyewa"}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6E3DC] p-4">
          <p className="text-xs text-[#615F58]">Mobil Siap</p>
          <p className="text-2xl font-semibold text-[#1A1916] tabular-nums mt-1.5">
            {summary.armadaSiap}
            <span className="text-sm font-normal text-[#7A786F]">
              {" "}
              / {summary.totalArmada}
            </span>
          </p>
          <p className="text-xs text-[#7A786F] mt-1">{armadaSubtext}</p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6E3DC] p-4">
          <p className="text-xs text-[#615F58]">Belum Lunas</p>
          <p className="text-2xl font-semibold text-[#1A1916] tabular-nums mt-1.5">
            {formatRupiah(summary.belumLunasNominal)}
          </p>
          <p className="text-xs text-[#7A786F] mt-1">
            {summary.belumLunasJumlah} sewa menunggu bayar
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#E6E3DC] p-4">
          <p className="text-xs text-[#615F58]">
            Uang Masuk ({formatBulanId(summary.bulanIniKey).split(" ")[0]})
          </p>
          <p className="text-2xl font-semibold text-[#1A1916] tabular-nums mt-1.5">
            {formatRupiah(summary.uangMasukBulanIni)}
          </p>
          <p className="text-xs text-[#7A786F] mt-1">
            {summary.sewaBulanIni} sewa harian bulan ini
          </p>
        </div>
      </div>

      {hasNoArmada && (
        <section className="bg-white rounded-2xl border border-[#E6E3DC] p-6">
          <h2 className="text-base font-semibold text-[#1A1916]">
            Daftar armada masih kosong
          </h2>
          <p className="text-sm text-[#615F58] mt-1 max-w-xl leading-relaxed">
            Tambahkan mobil manual atau muat ulang 11 model armada standar Fajar
            Trans agar langsung sinkron dengan katalog website.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onGoToTab("armada")}
              className="h-10 px-4 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
            >
              <Car className="w-4 h-4 text-[#F0A500]" />
              Tambah Mobil Manual
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onImportCatalog}
              className="h-10 px-4 rounded-xl border border-[#D8D4CA] bg-white hover:bg-[#F7F6F2] text-[#1A1916] text-sm font-medium inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#C27200]" />
              Muat 11 Katalog Resmi
            </button>
          </div>
        </section>
      )}

      {!hasNoArmada && hasNoTransactions && (
        <section className="bg-white rounded-2xl border border-[#E6E3DC] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-[#1A1916]">
              {data.armada.length} armada siap digunakan &amp; tampil otomatis
              di website
            </h2>
            <p className="text-xs text-[#615F58] mt-1 leading-relaxed max-w-xl">
              Lengkapi rekening bank &amp; kop surat di Pengaturan Invoice, lalu
              catat transaksi sewa pertama Anda.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenNewSewa}
              className="h-9 px-3.5 rounded-xl bg-[#1A1916] hover:bg-[#2F2D28] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#F0A500]" />
              Catat Sewa Pertama
            </button>
            <button
              type="button"
              onClick={() => onGoToTab("pengaturan")}
              className="h-9 px-3.5 rounded-xl border border-[#D8D4CA] bg-white hover:bg-[#F7F6F2] text-[#1A1916] text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#C27200]" />
              Atur Kop &amp; Rekening
            </button>
          </div>
        </section>
      )}

      {!hasNoArmada && (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EEECE6] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-[#C27200]" />
                  <h2 className="text-sm font-semibold text-[#1A1916]">
                    Jadwal Aktif &amp; 7 Hari Ke Depan (
                    {summary.jadwalTerdekat.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onGoToTab("sewa")}
                  className="text-xs font-medium text-[#615F58] hover:text-[#1A1916] cursor-pointer"
                >
                  Lihat semua
                </button>
              </div>

              {summary.jadwalTerdekat.length === 0 ? (
                <div className="p-6 text-sm text-[#7A786F]">
                  Tidak ada mobil sewa harian yang sedang jalan atau booking
                  dalam 7 hari ke depan.
                </div>
              ) : (
                <div className="divide-y divide-[#EEECE6]">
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
                            <span className="text-sm font-medium text-[#1A1916] truncate">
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
                          <p className="text-xs text-[#615F58] mt-1">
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
                              className="h-8 px-3 rounded-lg bg-[#1A1916] hover:bg-[#2F2D28] text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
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

            <section className="bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EEECE6] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-[#C27200]" />
                  <h2 className="text-sm font-semibold text-[#1A1916]">
                    Tagihan Belum Lunas ({summary.tagihanAktif.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onGoToTab("sewa")}
                  className="text-xs font-medium text-[#615F58] hover:text-[#1A1916] cursor-pointer"
                >
                  Kelola
                </button>
              </div>

              {summary.tagihanAktif.length === 0 ? (
                <div className="p-6 text-sm text-[#7A786F]">
                  Tidak ada sisa tagihan. Semua sewa harian sudah lunas.
                </div>
              ) : (
                <div className="divide-y divide-[#EEECE6]">
                  {summary.tagihanAktif.slice(0, 6).map((item) => (
                    <div
                      key={item.id}
                      className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#1A1916] truncate">
                          {item.namaPenyewa}
                        </p>
                        <p className="text-xs text-[#615F58] mt-0.5">
                          {item.namaArmada} &middot;{" "}
                          {formatTanggalId(item.tanggalMulai)} ({item.jamMulai})
                        </p>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                        <div className="text-left sm:text-right">
                          <p className="text-sm font-semibold text-[#1A1916] tabular-nums">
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
                          className="h-8 px-3 rounded-lg border border-[#D8D4CA] bg-white hover:bg-[#F7F6F2] text-[#1A1916] text-xs font-medium cursor-pointer disabled:opacity-50"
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

          {summary.kontrakAktifList.length > 0 && (
            <section className="bg-white rounded-2xl border border-[#E6E3DC] overflow-hidden">
              <div className="px-5 py-4 border-b border-[#EEECE6] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-violet-700" />
                  <h2 className="text-sm font-semibold text-[#1A1916]">
                    Unit Masuk Kontrak ({summary.kontrakAktifList.length})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onGoToTab("kontrak")}
                  className="text-xs font-medium text-[#615F58] hover:text-[#1A1916] cursor-pointer"
                >
                  Kelola kontrak
                </button>
              </div>
              <div className="divide-y divide-[#EEECE6]">
                {summary.kontrakAktifList.map((k) => (
                  <div
                    key={k.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-[#1A1916]">
                        {k.namaArmada}
                        {k.platNomor ? ` (${k.platNomor})` : ""} &middot;{" "}
                        <span className="font-normal text-[#615F58]">
                          {k.namaPihak}
                        </span>
                      </p>
                      <p className="text-xs text-[#7A786F]">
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
                      <span className="text-xs font-medium text-[#1A1916] tabular-nums">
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
