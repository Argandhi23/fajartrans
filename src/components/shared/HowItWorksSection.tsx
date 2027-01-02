import { CalendarCheck, CarFront, FileCheck2, MessageCircle } from "lucide-react";
import Reveal from "@/components/shared/Reveal";

const STEPS = [
  {
    step: "1",
    title: "Pilih unit & paket",
    description:
      "Tentukan mobil sesuai kapasitas penumpang—lepas kunci atau lengkap dengan supir.",
    icon: CarFront,
  },
  {
    step: "2",
    title: "Konfirmasi jadwal",
    description:
      "Hubungi WhatsApp admin dengan tanggal, jam berangkat, dan durasi sewa.",
    icon: MessageCircle,
  },
  {
    step: "3",
    title: "Kunci jadwal & DP",
    description:
      "Lengkapi verifikasi singkat dan terima nota WA atau invoice PDF resmi.",
    icon: FileCheck2,
  },
  {
    step: "4",
    title: "Unit siap berangkat",
    description:
      "Ambil di garasi Tempursari atau jadwalkan antar-jemput langsung ke alamat Anda.",
    icon: CalendarCheck,
  },
];

export default function HowItWorksSection() {
  return (
    <section className="py-18 sm:py-22 bg-[#141412] text-white">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <Reveal className="max-w-xl mb-12">
          <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight leading-tight">
            Cara pemesanan singkat, dari cek unit sampai mobil jalan.
          </h2>
        </Reveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {STEPS.map((item, idx) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.step} delayMs={idx * 70}>
                <div className="h-full rounded-2xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 hover:border-[#D9820B]/40 p-6 flex flex-col justify-between gap-6 transition-all duration-300">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#D9820B]/15 text-[#F0A500] text-sm font-bold flex items-center justify-center tabular-nums">
                      {item.step}
                    </span>
                    <Icon className="w-5 h-5 text-[#A5A49E]" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-white">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#B2B1AA] leading-relaxed mt-2">
                      {item.description}
                    </p>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
