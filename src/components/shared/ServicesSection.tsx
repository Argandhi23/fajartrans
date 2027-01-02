import { Building2, Car, Compass, Plane } from "lucide-react";
import Reveal from "@/components/shared/Reveal";

const SERVICES = [
  {
    icon: Car,
    title: "Rental Harian & Lepas Kunci",
    description:
      "Pilihan city car hingga MPV keluarga, transmisi manual maupun matic, siap dipakai untuk keperluan pribadi atau mudik dengan syarat yang ringkas.",
    meta: "Mulai Rp275.000 / 24 jam",
  },
  {
    icon: Building2,
    title: "Dinas Kantor & Kontrak Bulanan",
    description:
      "Mendukung mobilitas instansi, proyek, dan kunjungan kerja di Madiun. Dilengkapi invoice PDF resmi bernomor nota dan rincian biaya rapi.",
    meta: "Mendukung kontrak bulanan & korporat",
  },
  {
    icon: Plane,
    title: "Antar-Jemput Bandara & Stasiun",
    description:
      "Penjemputan tepat waktu dari dan menuju Stasiun Madiun, Bandara Adi Soemarmo Solo, YIA Yogyakarta, hingga Bandara Juanda Surabaya.",
    meta: "Supir lokal ramah & tepat waktu",
  },
  {
    icon: Compass,
    title: "Paket Wisata & Ziarah Wali",
    description:
      "Armada Toyota Hiace Commuter, Hiace Premio, dan Isuzu Elf Long berkapasitas besar untuk perjalanan rombongan Jawa–Bali.",
    meta: "Kapasitas hingga 19 penumpang",
  },
];

export default function ServicesSection() {
  return (
    <section className="py-18 sm:py-24 bg-[#F6F6F4] border-b border-[#E8E7E3]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left Sticky Heading */}
          <Reveal className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#141412] tracking-tight leading-tight">
              Satu armada siap untuk perjalanan pribadi maupun instansi.
            </h2>
            <p className="text-sm sm:text-base text-[#595954] leading-relaxed">
              Berbasis di Wungu, Madiun—kami melayani area Madiun, Magetan,
              Ngawi, Ponorogo, Caruban, dan perjalanan lintas provinsi.
            </p>
          </Reveal>

          {/* Right Border-Divided Editorial Rows (not identical SaaS card boxes) */}
          <div className="lg:col-span-8 divide-y divide-[#E2E1DC] border-t border-b border-[#E2E1DC]">
            {SERVICES.map((service, idx) => {
              const Icon = service.icon;
              return (
                <Reveal key={service.title} delayMs={idx * 65}>
                  <div className="group py-6 sm:py-7 flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-6 transition-colors hover:bg-white/70 sm:px-5 sm:-mx-5 rounded-xl">
                    <div className="w-11 h-11 rounded-xl bg-white border border-[#E5E4DF] group-hover:border-[#D9820B]/50 text-[#D9820B] flex items-center justify-center shrink-0 transition-all duration-300 group-hover:scale-105">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                        <h3 className="font-display text-lg sm:text-xl font-bold text-[#141412] tracking-tight">
                          {service.title}
                        </h3>
                        <span className="text-xs font-semibold text-[#965500] shrink-0">
                          {service.meta}
                        </span>
                      </div>
                      <p className="text-sm text-[#595954] leading-relaxed mt-1.5 max-w-2xl">
                        {service.description}
                      </p>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
