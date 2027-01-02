import Link from "next/link";
import { ArrowLeft, Car } from "lucide-react";

export default function NotFound() {
  return (
    <section className="min-h-[65vh] bg-white flex items-center justify-center px-5 py-20">
      <div className="max-w-md w-full text-center space-y-6 anim-enter">
        <p className="font-display text-5xl font-extrabold text-[#D9820B] tabular-nums">
          404
        </p>

        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#141412] tracking-tight">
          Halaman tidak ditemukan.
        </h1>

        <p className="text-sm sm:text-base text-[#595954] leading-relaxed">
          Tautan yang Anda buka mungkin sudah dipindahkan atau tidak tersedia.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link
            href="/"
            className="h-11 px-6 rounded-full bg-[#141412] hover:bg-[#D9820B] active:scale-[0.97] text-white text-sm font-semibold inline-flex items-center gap-2 transition-all"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Beranda
          </Link>
          <Link
            href="/armada"
            className="h-11 px-6 rounded-full bg-[#F6F6F4] hover:bg-[#ECEBE6] active:scale-[0.97] text-[#141412] text-sm font-semibold inline-flex items-center gap-2 transition-all"
          >
            <Car className="w-4 h-4 text-[#D9820B]" />
            Lihat Armada
          </Link>
        </div>
      </div>
    </section>
  );
}
