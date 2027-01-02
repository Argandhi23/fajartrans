"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { companyInfo } from "@/lib/data";
import { resolveCarCategory } from "@/lib/vehicle-photo";
import type { Car, CarCategory } from "@/types";
import CarCard from "@/components/shared/CarCard";
import Reveal from "@/components/shared/Reveal";
import { Building2, ChevronDown, MessageCircle, Search, SlidersHorizontal } from "lucide-react";

type CategoryFilter = "Semua" | CarCategory;
type ServiceFilter = "Semua" | "Lepas Kunci" | "Dengan Supir";
type SortMode = "default" | "price-asc" | "price-desc";

const VALID_CATEGORIES: CategoryFilter[] = ["Semua", "City Car", "MPV", "Minibus"];

export default function ArmadaCatalogClient({ cars }: { cars: Car[] }) {
  const searchParams = useSearchParams();
  const initialParam = searchParams.get("kategori") as CategoryFilter | null;
  const initialCategory: CategoryFilter =
    initialParam && VALID_CATEGORIES.includes(initialParam)
      ? initialParam
      : "Semua";

  const [category, setCategory] = useState<CategoryFilter>(initialCategory);
  const [service, setService] = useState<ServiceFilter>("Semua");
  const [sort, setSort] = useState<SortMode>("default");
  const [query, setQuery] = useState("");

  const categoryCounts = useMemo(() => {
    const counts = { Semua: cars.length, "City Car": 0, MPV: 0, Minibus: 0 };
    for (const car of cars) {
      counts[resolveCarCategory(car)] += 1;
    }
    return counts;
  }, [cars]);

  const filteredCars = useMemo(() => {
    const q = query.trim().toLowerCase();
    const result = cars.filter((car) => {
      const cat = resolveCarCategory(car);
      const isDriver = car.duration.toLowerCase().includes("driver");
      if (category !== "Semua" && cat !== category) return false;
      if (service === "Lepas Kunci" && isDriver) return false;
      if (service === "Dengan Supir" && !isDriver) return false;
      const colorText = car.colors?.map((v) => v.name).join(" ") ?? car.color ?? "";
      if (
        q &&
        !`${car.name} ${cat} ${car.duration} ${colorText}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });

    if (sort === "price-asc") {
      return [...result].sort((a, b) => a.price - b.price);
    }
    if (sort === "price-desc") {
      return [...result].sort((a, b) => b.price - a.price);
    }
    return result;
  }, [cars, category, service, sort, query]);

  const totalUnits = useMemo(
    () => cars.reduce((sum, c) => sum + (c.unitCount ?? 1), 0),
    [cars]
  );

  const filteredUnits = useMemo(
    () => filteredCars.reduce((sum, c) => sum + (c.unitCount ?? 1), 0),
    [filteredCars]
  );

  return (
    <div className="bg-white min-h-screen pb-24">
      {/* Compact Showroom Header */}
      <section className="pt-9 pb-7 border-b border-[#E8E7E3] bg-[#F6F6F4]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="max-w-2xl anim-enter">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.85rem] font-bold text-[#141412] tracking-[-0.03em] leading-tight">
              Katalog Armada Fajar Trans
            </h1>
            <p className="text-sm sm:text-base text-[#595954] mt-2.5 leading-relaxed">
              Pilih tipe mobil dan warna yang sesuai kebutuhan—semua unit dicek
              mesin dan kebersihan kabinnya sebelum serah terima.
            </p>
          </div>

          <div className="anim-enter-delay-1 shrink-0 text-xs text-[#595954]">
            Menampilkan{" "}
            <strong className="text-[#141412] tabular-nums">
              {filteredCars.length} model ({filteredUnits} dari {totalUnits} unit)
            </strong>
          </div>
        </div>
      </section>

      {/* Sticky Interactive Filter Bar */}
      <section className="sticky top-17 z-30 bg-white/95 backdrop-blur-md border-b border-[#E8E7E3]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {VALID_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`h-9 px-3.5 rounded-full text-xs font-semibold transition-all active:scale-[0.97] cursor-pointer ${
                    active
                      ? "bg-[#141412] text-white"
                      : "bg-[#F6F6F4] text-[#4D4C47] hover:bg-[#ECEBE6] hover:text-[#141412]"
                  }`}
                >
                  {cat}{" "}
                  <span className={active ? "text-[#F0A500]" : "text-[#8A8983]"}>
                    ({categoryCounts[cat]})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
            <div className="relative flex-1 sm:w-52">
              <Search className="w-4 h-4 text-[#8A8983] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari Brio, Avanza FC, Innova, putih..."
                className="w-full h-9 rounded-xl border border-[#DDDCD7] bg-white pl-9 pr-3 text-xs text-[#141412] placeholder:text-[#9A9992] focus:border-[#D9820B] focus:outline-none"
              />
            </div>

            <div className="relative inline-flex items-center">
              <select
                aria-label="Filter layanan"
                value={service}
                onChange={(e) => setService(e.target.value as ServiceFilter)}
                className="h-9 appearance-none rounded-xl border border-[#DDDCD7] bg-white pl-3 pr-8 text-xs font-medium text-[#141412] focus:border-[#D9820B] focus:outline-none cursor-pointer"
              >
                <option value="Semua">Semua Layanan</option>
                <option value="Lepas Kunci">Lepas Kunci</option>
                <option value="Dengan Supir">Dengan Supir</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#8A8983] absolute right-2.5 pointer-events-none" />
            </div>

            <div className="relative inline-flex items-center">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#8A8983] absolute left-3 pointer-events-none" />
              <select
                aria-label="Urutkan harga"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortMode)}
                className="h-9 appearance-none rounded-xl border border-[#DDDCD7] bg-white pl-8 pr-8 text-xs font-medium text-[#141412] focus:border-[#D9820B] focus:outline-none cursor-pointer"
              >
                <option value="default">Urutan Standar</option>
                <option value="price-asc">Harga Terendah</option>
                <option value="price-desc">Harga Tertinggi</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#8A8983] absolute right-2.5 pointer-events-none" />
            </div>
          </div>
        </div>
      </section>

      {/* Showroom Grid */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pt-9">
        {filteredCars.length === 0 ? (
          <div className="bg-[#F6F6F4] rounded-2xl border border-[#E8E7E3] p-12 text-center">
            <p className="font-display text-lg font-bold text-[#141412]">
              Armada tidak ditemukan
            </p>
            <p className="text-sm text-[#595954] mt-1">
              Ubah kata kunci pencarian atau tampilkan semua kategori.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory("Semua");
                setService("Semua");
                setQuery("");
              }}
              className="mt-5 h-10 px-5 rounded-full bg-[#141412] text-white text-xs font-semibold active:scale-95 transition-transform cursor-pointer"
            >
              Tampilkan Semua Armada
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
            {filteredCars.map((car, idx) => (
              <Reveal key={car.id} delayMs={Math.min(idx, 5) * 45} className="h-full">
                <CarCard car={car} />
              </Reveal>
            ))}
          </div>
        )}

        {/* Corporate & Monthly Contract Banner */}
        <Reveal className="mt-14">
          <div className="rounded-3xl bg-[#141412] text-white p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4 max-w-2xl">
              <div className="w-12 h-12 rounded-2xl bg-[#D9820B]/15 border border-[#D9820B]/30 text-[#F0A500] flex items-center justify-center shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                  Sewa untuk Dinas Kantor atau Kontrak Bulanan?
                </h2>
                <p className="text-sm text-[#B2B1AA] mt-1.5 leading-relaxed">
                  Tersedia tarif khusus kontrak bulanan untuk perusahaan,
                  proyek, dan instansi di Madiun lengkap dengan penerbitan
                  invoice PDF resmi.
                </p>
              </div>
            </div>

            <a
              href={`https://wa.me/${companyInfo.whatsapp}?text=${encodeURIComponent("Halo Fajar Trans Madiun, saya ingin menanyakan penawaran sewa kendaraan untuk kebutuhan kantor/kontrak bulanan.")}`}
              target="_blank"
              rel="noopener noreferrer"
              className="h-11 px-6 rounded-full bg-[#D9820B] hover:bg-[#E5921E] active:scale-[0.97] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 shrink-0 transition-all"
            >
              <MessageCircle className="w-4 h-4" />
              Minta Penawaran Korporat
            </a>
          </div>
        </Reveal>
      </section>
    </div>
  );
}
