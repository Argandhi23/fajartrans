"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { companyInfo } from "@/lib/data";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
  SheetHeader,
} from "@/components/ui/sheet";
import { Menu, MessageCircle, ArrowUpRight } from "lucide-react";

const NAV_LINKS = [
  { name: "Beranda", path: "/" },
  { name: "Armada", path: "/armada" },
  { name: "Tentang Kami", path: "/tentang-kami" },
  { name: "Kontak", path: "/kontak" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`no-print sticky top-0 z-50 w-full transition-all duration-300 ${
        scrolled
          ? "bg-white/95 backdrop-blur-md border-b border-[#E8E7E3] shadow-[0_2px_16px_rgba(20,20,18,0.05)]"
          : "bg-white/90 backdrop-blur-sm border-b border-[#F1F0EC]"
      }`}
    >
      <div className="max-w-7xl mx-auto h-17 px-5 sm:px-8 flex items-center justify-between gap-4">
        {/* Seamless Brand Logo — integrated directly into Navbar (no separate circle/box) */}
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="relative w-9 h-9 sm:w-10 sm:h-10 transition-transform duration-300 ease-out group-hover:scale-[1.06] active:scale-95">
            <Image
              src="/logo.png"
              alt="Logo Fajar Trans Madiun"
              fill
              sizes="40px"
              className="object-contain"
              priority
            />
          </div>
          <div className="leading-none">
            <span className="font-display text-lg sm:text-[1.3rem] font-bold tracking-tight text-[#141412] block">
              Fajar<span className="text-[#D9820B]">Trans</span>
            </span>
            <span className="text-[10.5px] font-medium text-[#6C6B66] tracking-wide">
              Madiun
            </span>
          </div>
        </Link>

        {/* Desktop Navigation */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-1"
        >
          {NAV_LINKS.map((link) => {
            const active =
              link.path === "/"
                ? pathname === "/"
                : pathname === link.path || pathname.startsWith(`${link.path}/`);
            return (
              <Link
                key={link.path}
                href={link.path}
                className={`relative px-4 py-2 text-sm font-medium transition-colors duration-200 ${
                  active
                    ? "text-[#141412] font-semibold"
                    : "text-[#595954] hover:text-[#141412]"
                }`}
              >
                {link.name}
                <span
                  className={`absolute left-4 right-4 bottom-0.5 h-[2px] rounded-full bg-[#D9820B] transition-all duration-300 ease-out origin-left ${
                    active ? "scale-x-100 opacity-100" : "scale-x-0 opacity-0"
                  }`}
                />
              </Link>
            );
          })}
        </nav>

        {/* Right Action + Mobile Drawer */}
        <div className="flex items-center gap-2.5">
          <a
            href={`https://wa.me/${companyInfo.whatsapp}?text=${encodeURIComponent("Halo Fajar Trans Madiun, saya ingin menanyakan ketersediaan sewa mobil.")}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-2 h-10 px-5 rounded-full bg-[#141412] hover:bg-[#D9820B] active:scale-[0.97] text-white text-sm font-semibold transition-all duration-200"
          >
            <MessageCircle className="w-4 h-4" />
            <span>Pesan via WA</span>
          </a>

          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                aria-label="Buka menu navigasi"
                className="md:hidden h-10 w-10 rounded-xl border border-[#E8E7E3] bg-white text-[#141412] flex items-center justify-center hover:bg-[#F6F6F4] active:scale-95 transition-all cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
            </SheetTrigger>

            <SheetContent
              side="right"
              className="w-[300px] sm:w-[340px] bg-white border-l border-[#E8E7E3] p-0 flex flex-col"
            >
              <SheetHeader className="px-6 py-5 border-b border-[#EFECE6] text-left flex flex-row items-center gap-2.5 space-y-0">
                <div className="relative w-9 h-9 shrink-0">
                  <Image
                    src="/logo.png"
                    alt="Fajar Trans Logo"
                    fill
                    sizes="36px"
                    className="object-contain"
                  />
                </div>
                <SheetTitle className="font-display text-lg font-bold text-[#141412] m-0">
                  Fajar<span className="text-[#D9820B]">Trans</span>
                </SheetTitle>
              </SheetHeader>

              <div className="flex-1 p-4 space-y-1">
                {NAV_LINKS.map((link) => {
                  const active =
                    link.path === "/"
                      ? pathname === "/"
                      : pathname === link.path ||
                        pathname.startsWith(`${link.path}/`);
                  return (
                    <Link
                      key={link.path}
                      href={link.path}
                      onClick={() => setIsOpen(false)}
                      className={`flex items-center justify-between px-4 py-3.5 rounded-xl text-sm font-semibold transition-all active:scale-[0.98] ${
                        active
                          ? "bg-[#FEF5E4] text-[#965500]"
                          : "text-[#3B3B37] hover:bg-[#F6F6F4]"
                      }`}
                    >
                      <span>{link.name}</span>
                      <ArrowUpRight
                        className={`w-4 h-4 ${
                          active ? "text-[#D9820B]" : "text-[#8C8B85]"
                        }`}
                      />
                    </Link>
                  );
                })}
              </div>

              <div className="p-5 border-t border-[#EFECE6] bg-[#FAFAFA]">
                <a
                  href={`https://wa.me/${companyInfo.whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full h-12 rounded-xl bg-[#D9820B] hover:bg-[#BF7006] active:scale-[0.98] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-all"
                >
                  <MessageCircle className="w-4 h-4" />
                  Hubungi via WhatsApp
                </a>
                <p className="text-[11px] text-[#7A7973] text-center mt-2.5">
                  Layanan 24 jam · Garasi Tempursari, Madiun
                </p>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
