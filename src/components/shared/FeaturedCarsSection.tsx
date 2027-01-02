import Link from "next/link";
import type { Car } from "@/types";
import CarCard from "@/components/shared/CarCard";
import Reveal from "@/components/shared/Reveal";
import { ArrowRight } from "lucide-react";

const PREFERRED_KEYWORDS = ["brio", "avanza", "innova", "hiace"];

export default function FeaturedCarsSection({ cars }: { cars: Car[] }) {
  const totalUnits = cars.reduce((sum, c) => sum + (c.unitCount ?? 1), 0);
  const featuredCars: Car[] = [];
  const usedIds = new Set<string>();

  for (const kw of PREFERRED_KEYWORDS) {
    const match = cars.find(
      (c) => !usedIds.has(c.id) && c.name.toLowerCase().includes(kw)
    );
    if (match) {
      featuredCars.push(match);
      usedIds.add(match.id);
    }
  }
  for (const car of cars) {
    if (featuredCars.length >= 4) break;
    if (!usedIds.has(car.id)) {
      featuredCars.push(car);
      usedIds.add(car.id);
    }
  }

  return (
    <section className="py-18 sm:py-24 bg-white">
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        <Reveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-10">
            <div className="max-w-xl">
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#141412] tracking-tight leading-tight">
                Armada yang paling sering dipilih pelanggan kami.
              </h2>
            </div>

            <Link
              href="/armada"
              className="self-start md:self-auto shrink-0 whitespace-nowrap inline-flex items-center gap-2 h-11 px-5 rounded-full bg-[#F6F6F4] hover:bg-[#141412] hover:text-white active:scale-[0.97] text-[#141412] text-sm font-semibold transition-all"
            >
              Lihat Semua ({totalUnits} Unit)
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featuredCars.map((car, idx) => (
            <Reveal key={car.id} delayMs={idx * 65} className="h-full">
              <CarCard car={car} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
