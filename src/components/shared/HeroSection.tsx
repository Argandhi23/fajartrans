import Image from "next/image";
import Link from "next/link";
import { companyInfo, formatRupiah } from "@/lib/data";
import { resolveCarCategory } from "@/lib/vehicle-photo";
import type { Car, CarCategory } from "@/types";
import { ArrowRight, ArrowUpRight, MessageCircle } from "lucide-react";

const CATEGORY_META: Array<{
  category: CarCategory;
  label: string;
  href: string;
  fallbackPrice: number;
}> = [
  {
    category: "City Car",
    label: "City Car",
    href: "/armada?kategori=City%20Car",
    fallbackPrice: 300000,
  },
  {
    category: "MPV",
    label: "MPV Keluarga",
    href: "/armada?kategori=MPV",
    fallbackPrice: 350000,
  },
  {
    category: "Minibus",
    label: "Hiace & Minibus",
    href: "/armada?kategori=Minibus",
    fallbackPrice: 1200000,
  },
];

export default function HeroSection({ cars }: { cars: Car[] }) {
  const totalUnits = cars.reduce((sum, car) => sum + (car.unitCount ?? 1), 0);
  const quickCategories = CATEGORY_META.map((item) => {
    const matching = cars.filter(
      (car) => resolveCarCategory(car) === item.category
    );
    const minPrice =
      matching.length > 0
        ? Math.min(...matching.map((c) => c.price))
        : item.fallbackPrice;
    return {
      ...item,
      price: `Mulai ${formatRupiah(minPrice)}`,
    };
  });
  return (
    <section className="bg-white pt-8 pb-16 sm:pt-12 sm:pb-22 border-b border-[#E8E7E3] overflow-hidden">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        {/* Top Asymmetric Editorial Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end pb-10 sm:pb-12">
          <div className="lg:col-span-7 anim-enter">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold text-[#141412] tracking-[-0.035em] leading-[1.05]">
              Sewa mobil Madiun yang bersih, terawat, dan tepat waktu.
            </h1>
          </div>

          <div className="lg:col-span-5 space-y-5 anim-enter-delay-1">
            <p className="text-sm sm:text-base text-[#595954] leading-relaxed">
              Dari pemakaian harian lepas kunci, perjalanan dinas instansi
              dengan invoice resmi, antar-jemput bandara, hingga rombongan
              wisata dan ziarah keluar kota.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <a
                href={`https://wa.me/${companyInfo.whatsapp}?text=${encodeURIComponent("Halo Fajar Trans Madiun, saya ingin cek ketersediaan sewa mobil.")}`}
                target="_blank"
                rel="noopener noreferrer"
                className="h-11 px-6 rounded-full bg-[#D9820B] hover:bg-[#BF7006] active:scale-[0.97] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all shadow-[0_6px_18px_rgba(217,130,11,0.22)]"
              >
                <MessageCircle className="w-4 h-4" />
                Pesan via WhatsApp
              </a>
              <Link
                href="/armada"
                className="h-11 px-6 rounded-full bg-[#F6F6F4] hover:bg-[#141412] hover:text-white active:scale-[0.97] text-[#141412] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-all"
              >
                Lihat {totalUnits} Armada
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* Panoramic Fleet Showcase Stage */}
        <div className="anim-enter-delay-2 relative rounded-3xl bg-[#F6F6F4] border border-[#E8E7E3] px-5 pt-8 pb-6 sm:px-10 sm:pt-12 sm:pb-8 overflow-hidden">
          <div className="relative w-full max-w-4xl mx-auto aspect-[16/7.6] sm:aspect-[16/6.6] anim-drift">
            <Image
              src="/rent.png"
              alt="Pilihan armada Fajar Trans Madiun: Honda Brio, Avanza, Xenia, Innova Reborn, dan Toyota Hiace"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 900px"
              className="object-contain drop-shadow-[0_22px_28px_rgba(20,20,18,0.16)]"
            />
          </div>

          {/* Interactive Quick Category Strip */}
          <div className="mt-6 sm:mt-8 pt-5 border-t border-[#E4E3DE] grid grid-cols-1 sm:grid-cols-3 gap-3 anim-enter-delay-3">
            {quickCategories.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="group flex items-center justify-between px-4 py-3 rounded-xl bg-white border border-[#E8E7E3] hover:border-[#D9820B]/60 active:scale-[0.985] transition-all"
              >
                <div>
                  <p className="text-sm font-bold text-[#141412] group-hover:text-[#B86A00] transition-colors">
                    {item.label}
                  </p>
                  <p className="text-xs text-[#6C6B66] tabular-nums mt-0.5">
                    {item.price} / hari
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#8C8B85] group-hover:text-[#D9820B] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
