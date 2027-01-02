import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { companyInfo } from "@/lib/data";
import Reveal from "@/components/shared/Reveal";
import { ArrowRight, Check, Clock, MapPin, ShieldCheck, Wrench } from "lucide-react";

export const metadata: Metadata = {
  title: "Tentang Kami",
  description:
    "Mengenal Fajar Trans Madiun, garasi utama di Tempursari Wungu, standar perawatan armada, dan komitmen layanan transportasi.",
};

const METRICS = [
  { value: "850+", label: "Pelanggan terlayani", note: "Pribadi & instansi" },
  { value: "1.200+", label: "Perjalanan selesai", note: "Dalam & luar kota" },
  { value: "4,9 / 5", label: "Rating Google Maps", note: "Ulasan terverifikasi" },
  { value: "24 Jam", label: "Layanan responsif", note: "Reservasi & darurat" },
];

const STANDARDS = [
  {
    icon: Wrench,
    title: "Perawatan Berkala Terjadwal",
    desc: "Servis mesin, pengecekan rem, tekanan ban, dan pembersihan kabin dijalankan sebelum setiap serah terima unit.",
  },
  {
    icon: ShieldCheck,
    title: "Harga Jelas & Invoice Resmi",
    desc: "Rincian biaya sewa, jadwal berangkat–pulang, hingga file invoice PDF resmi untuk kebutuhan kantor disampaikan di awal.",
  },
  {
    icon: Clock,
    title: "Ketepatan Waktu Penjemputan",
    desc: "Pengemudi kami terbiasa menyesuaikan jadwal kereta di Stasiun Madiun maupun penerbangan bandara dengan disiplin waktu.",
  },
  {
    icon: MapPin,
    title: "Garasi Jelas & Terbuka",
    desc: "Garasi utama kami di Tempursari, Wungu, Madiun selalu terbuka bila Anda ingin cek unit atau mengambil mobil langsung.",
  },
];

export default function TentangKamiPage() {
  return (
    <div className="bg-white">
      {/* Documentary Editorial Opening with Real Garage Photo */}
      <section className="py-12 sm:py-18 border-b border-[#E8E7E3]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-6 space-y-6 anim-enter">
              <h1 className="font-display text-3xl sm:text-5xl font-bold text-[#141412] tracking-[-0.03em] leading-[1.08]">
                Berangkat dari garasi sendiri, merawat setiap unit seperti milik
                pribadi.
              </h1>
              <div className="space-y-4 text-sm sm:text-base text-[#595954] leading-relaxed">
                <p>
                  <strong className="text-[#141412] font-semibold">
                    {companyInfo.name}
                  </strong>{" "}
                  tumbuh di Kabupaten Madiun dengan pegangan sederhana: mobil
                  sewa seharusnya selalu diserahkan dalam kondisi bersih, sehat
                  secara mekanis, dan datang tepat waktu.
                </p>
                <p>
                  Mulai dari keperluan keluarga, perjalanan dinas kantor, antar
                  jemput stasiun dan bandara, hingga rombongan luar kota, kami
                  menjaga komunikasi yang terbuka dari awal tanya jadwal sampai
                  unit kembali ke garasi.
                </p>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  href="/armada"
                  className="h-11 px-6 rounded-full bg-[#141412] hover:bg-[#D9820B] active:scale-[0.97] text-white text-sm font-semibold inline-flex items-center gap-2 transition-all"
                >
                  Lihat Katalog Armada
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/kontak"
                  className="h-11 px-6 rounded-full bg-[#F6F6F4] hover:bg-[#ECEBE6] active:scale-[0.97] text-[#141412] text-sm font-semibold inline-flex items-center transition-all"
                >
                  Lokasi Garasi Kami
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 anim-enter-delay-1">
              <figure className="rounded-3xl overflow-hidden border border-[#E8E7E3] bg-[#F6F6F4] p-2.5 shadow-[0_12px_32px_rgba(20,20,18,0.06)]">
                <div className="relative aspect-[4/3] w-full rounded-2xl overflow-hidden">
                  <Image
                    src="/garansi.jpeg"
                    alt="Garasi utama Fajar Trans Madiun di Tempursari, Wungu, Kabupaten Madiun"
                    fill
                    priority
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover transition-transform duration-700 hover:scale-[1.02]"
                  />
                </div>
                <figcaption className="px-3 pt-3 pb-1 flex items-center justify-between gap-3 text-xs text-[#595954]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#141412]">
                    <MapPin className="w-3.5 h-3.5 text-[#D9820B]" />
                    Garasi Utama Fajar Trans Madiun
                  </span>
                  <span>Tempursari, Kec. Wungu</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Hairline Metrics Strip */}
      <section className="bg-[#F6F6F4] border-b border-[#E8E7E3]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-0 lg:divide-x lg:divide-[#E2E1DC]">
            {METRICS.map((metric, idx) => (
              <Reveal
                key={metric.label}
                delayMs={idx * 65}
                className="lg:px-8 first:lg:pl-0 last:lg:pr-0"
              >
                <p className="font-display text-3xl sm:text-4xl font-extrabold text-[#141412] tabular-nums tracking-tight">
                  {metric.value}
                </p>
                <p className="text-sm font-semibold text-[#2E2E2A] mt-1.5">
                  {metric.label}
                </p>
                <p className="text-xs text-[#6C6B66] mt-0.5">{metric.note}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Visi & Misi Spread */}
      <section className="py-16 sm:py-22 bg-white border-b border-[#E8E7E3]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Reveal className="lg:col-span-5">
              <div className="h-full rounded-3xl bg-[#141412] text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
                <div className="space-y-3">
                  <span className="inline-block w-8 h-1 rounded-full bg-[#D9820B]" />
                  <h2 className="font-display text-2xl sm:text-3xl font-bold leading-snug">
                    Menjadi mitra transportasi paling dapat diandalkan di Madiun
                    dan Jawa Timur.
                  </h2>
                </div>
                <p className="text-sm text-[#B2B1AA] leading-relaxed">
                  Setiap perjalanan—mulai dari acara keluarga hingga agenda
                  kantor—kami tangani dengan standar keselamatan dan ketepatan
                  yang sama.
                </p>
              </div>
            </Reveal>

            <Reveal delayMs={90} className="lg:col-span-7">
              <div className="h-full rounded-3xl bg-[#F6F6F4] border border-[#E8E7E3] p-8 sm:p-10 flex flex-col justify-center">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#141412] mb-6">
                  Tiga komitmen yang kami jaga setiap hari.
                </h2>
                <ul className="space-y-4">
                  {[
                    "Menjaga seluruh unit selalu dalam kondisi prima lewat perawatan berkala dan standar kebersihan interior.",
                    "Menghadirkan pengemudi yang sopan, hafal rute Jawa–Bali, dan menghargai jadwal perjalanan Anda.",
                    "Memberikan skema tarif yang transparan, kompetitif, dan dilengkapi bukti nota serta invoice PDF resmi.",
                  ].map((misi) => (
                    <li key={misi} className="flex items-start gap-3.5">
                      <span className="w-6 h-6 rounded-full bg-[#FEF5E4] border border-[#F0D6A3] text-[#965500] flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <span className="text-sm sm:text-base text-[#4A4944] leading-relaxed">
                        {misi}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Hairline Standards Grid (Icons instead of artificial 01/02/03/04 numbering) */}
      <section className="py-16 sm:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <Reveal className="max-w-xl mb-12">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#141412] tracking-tight">
              Kenapa banyak pelanggan kembali menyewa di Fajar Trans.
            </h2>
          </Reveal>

          <div className="grid grid-cols-1 md:grid-cols-2 border-t border-[#E4E3DE]">
            {STANDARDS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal
                  key={item.title}
                  delayMs={idx * 65}
                  className={`py-8 border-b border-[#E4E3DE] ${
                    idx % 2 === 0 ? "md:pr-10 md:border-r" : "md:pl-10"
                  }`}
                >
                  <div className="w-10 h-10 rounded-xl bg-[#FEF5E4] text-[#B86A00] flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#141412]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#595954] leading-relaxed mt-2 max-w-md">
                    {item.desc}
                  </p>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
