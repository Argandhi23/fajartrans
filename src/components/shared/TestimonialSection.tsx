import { Star } from "lucide-react";
import Reveal from "@/components/shared/Reveal";

const TESTIMONIALS = [
  {
    id: 1,
    name: "Ayu Fernanda",
    text: "Mantap pelayanan ramah, unit terawat dan dalamnya bersih, sangat direkomendasikan lain kali pasti sewa di sini lagi.",
  },
  {
    id: 2,
    name: "Avi Saputro",
    text: "Unit sangat nyaman, pelayanan ramah, dan proses serah terima cepat. Mantap pokoknya.",
  },
  {
    id: 3,
    name: "Bayu Lemu",
    text: "Mobil bersih, AC dingin, dan nyaman dipakai perjalanan jauh bersama keluarga.",
  },
];

export default function TestimonialSection() {
  return (
    <section className="py-18 sm:py-24 bg-white">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Rating Summary */}
          <Reveal className="lg:col-span-4 space-y-4">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#141412] tracking-tight leading-tight">
              Kata pelanggan setelah berkendara bersama kami.
            </h2>

            <div className="pt-3 flex items-center gap-4">
              <span className="font-display text-4xl font-extrabold text-[#141412] tabular-nums">
                4,9
              </span>
              <div>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, idx) => (
                    <Star
                      key={idx}
                      className="w-4 h-4 fill-[#D9820B] text-[#D9820B]"
                    />
                  ))}
                </div>
                <p className="text-xs text-[#6C6B66] mt-1">
                  Ulasan Google Maps Fajar Trans Madiun
                </p>
              </div>
            </div>
          </Reveal>

          {/* Right Editorial Quote Columns (hairline top rule — no generic boxed cards) */}
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-3 gap-7">
            {TESTIMONIALS.map((review, idx) => (
              <Reveal key={review.id} delayMs={idx * 75}>
                <figure className="pt-5 border-t-2 border-[#E8E7E3] hover:border-[#D9820B] transition-colors duration-300 flex flex-col justify-between gap-5 h-full">
                  <blockquote className="text-sm text-[#3B3B37] leading-relaxed">
                    &ldquo;{review.text}&rdquo;
                  </blockquote>
                  <figcaption className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#141412]">
                      {review.name}
                    </span>
                    <span className="text-[#7A7973]">Google Maps</span>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
