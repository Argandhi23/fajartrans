import Link from "next/link";
import Image from "next/image";
import { companyInfo } from "@/lib/data";
import { Mail, Phone, Instagram, MapPin, ArrowUpRight } from "lucide-react";
import VisitorCounter from "@/components/shared/VisitorCounter";

export default function Footer() {
  const currentYear = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
  }).format(new Date());

  return (
    <footer className="no-print bg-[#141412] text-[#E6E5E0] border-t border-[#242420]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 pt-16 pb-10">
        {/* Top Consultation Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-7 pb-12 mb-12 border-b border-white/10">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight">
              Siap berangkat? Cek jadwal armada bersama admin kami.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={`https://wa.me/${companyInfo.whatsapp}?text=${encodeURIComponent("Halo Fajar Trans Madiun, saya ingin menanyakan ketersediaan armada.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 h-11 px-6 rounded-full bg-[#D9820B] hover:bg-[#E5921E] active:scale-[0.97] text-white font-semibold text-sm transition-all"
            >
              Chat WhatsApp 24 Jam
              <ArrowUpRight className="w-4 h-4" />
            </a>
            <Link
              href="/armada"
              className="inline-flex items-center gap-2 h-11 px-6 rounded-full border border-white/15 hover:border-white/35 active:scale-[0.97] text-sm font-medium text-[#E6E5E0] hover:text-white transition-all"
            >
              Lihat Armada
            </Link>
          </div>
        </div>

        {/* Main Columns */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12">
          {/* Brand with seamless logo */}
          <div className="md:col-span-5 space-y-4">
            <Link href="/" className="inline-flex items-center gap-2.5 group">
              <div className="relative w-10 h-10 transition-transform duration-300 group-hover:scale-105">
                <Image
                  src="/logo.png"
                  alt="Fajar Trans Logo"
                  fill
                  sizes="40px"
                  className="object-contain"
                />
              </div>
              <div>
                <span className="font-display text-xl font-bold tracking-tight text-white block leading-none">
                  Fajar<span className="text-[#E89B25]">Trans</span>
                </span>
                <span className="text-[11px] text-[#9E9D97]">Madiun</span>
              </div>
            </Link>

            <p className="text-sm text-[#A5A49E] leading-relaxed max-w-sm">
              Rental mobil lepas kunci, perjalanan dengan supir, antar jemput
              bandara, paket wisata, ziarah wali, serta armada operasional
              kantor dengan invoice resmi di Madiun.
            </p>

            <div className="flex items-center gap-2.5 pt-1">
              <a
                href="https://www.instagram.com/fajar.c?igsh=MW04M2hyYTF1NTVuaw=="
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#CFCFC9] hover:bg-[#D9820B] hover:border-[#D9820B] hover:text-white active:scale-95 transition-all"
                aria-label="Instagram Fajar Trans"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://www.tiktok.com/@fajartc?_r=1&_t=ZS-94eBc92QA6y"
                target="_blank"
                rel="noopener noreferrer"
                className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#CFCFC9] hover:bg-[#D9820B] hover:border-[#D9820B] hover:text-white active:scale-95 transition-all"
                aria-label="TikTok Fajar Trans"
              >
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4">
                  <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
                </svg>
              </a>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-sm font-semibold text-white mb-4">Halaman</h3>
            <ul className="space-y-3 text-sm">
              {[
                { name: "Beranda", path: "/" },
                { name: "Katalog Armada", path: "/armada" },
                { name: "Tentang Kami", path: "/tentang-kami" },
                { name: "Kontak & Lokasi", path: "/kontak" },
              ].map((link) => (
                <li key={link.path}>
                  <Link
                    href={link.path}
                    className="text-[#A5A49E] hover:text-[#E89B25] transition-colors"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4">
            <h3 className="text-sm font-semibold text-white mb-4">
              Kontak &amp; Garasi
            </h3>
            <ul className="space-y-3.5 text-sm text-[#A5A49E]">
              <li>
                <a
                  href={`https://wa.me/${companyInfo.whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-start gap-3 hover:text-white transition-colors"
                >
                  <Phone className="w-4 h-4 text-[#E89B25] shrink-0 mt-0.5" />
                  <span>+62 897-7312-135 (WhatsApp 24 Jam)</span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${companyInfo.email}`}
                  className="inline-flex items-start gap-3 hover:text-white transition-colors"
                >
                  <Mail className="w-4 h-4 text-[#E89B25] shrink-0 mt-0.5" />
                  <span>{companyInfo.email}</span>
                </a>
              </li>
              <li className="inline-flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#E89B25] shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  Jl. Cemp. Sari, Nongkobener, Tempursari, Kec. Wungu, Kab.
                  Madiun, Jawa Timur 63181
                </span>
              </li>
            </ul>
          </div>
        </div>

        <VisitorCounter />

        <div className="pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#8A8983]">
          <p>
            &copy; {currentYear} {companyInfo.name}. Hak cipta dilindungi.
          </p>
          <p>Garasi Tempursari, Wungu, Kabupaten Madiun</p>
        </div>
      </div>
    </footer>
  );
}
