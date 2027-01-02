"use client";

import { useState } from "react";
import Image from "next/image";
import { Car, CarColorVariant } from "@/types";
import { formatRupiah, companyInfo } from "@/lib/data";
import { resolveCarCategory, resolveColorSwatch } from "@/lib/vehicle-photo";
import { Clock, KeyRound, MessageCircle, UserCheck } from "lucide-react";

export default function CarCard({ car }: { car: Car }) {
  const colorVariants: CarColorVariant[] =
    car.colors && car.colors.length > 0
      ? car.colors
      : car.color
        ? [
            {
              name: car.color,
              swatch: resolveColorSwatch(car.color),
              imageUrl: car.imageUrl,
              unitCount: car.unitCount ?? 1,
            },
          ]
        : [];

  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const safeIdx =
    selectedColorIdx < colorVariants.length ? selectedColorIdx : 0;
  const activeVariant = colorVariants[safeIdx];
  const activeImageUrl = activeVariant?.imageUrl ?? car.imageUrl;
  const activeColorName = activeVariant?.name ?? car.color;

  const colorLabel = activeColorName ? ` warna ${activeColorName}` : "";
  const waMessage = `Halo Fajar Trans Madiun, saya ingin menanyakan ketersediaan sewa mobil ${car.name}${colorLabel} (${formatRupiah(car.price)}/${car.duration}).`;
  const waLink = `https://wa.me/${companyInfo.whatsapp}?text=${encodeURIComponent(waMessage)}`;
  const isWithDriver = car.duration.toLowerCase().includes("driver");
  const category = resolveCarCategory(car);

  return (
    <article className="group bg-white rounded-2xl border border-[#E8E7E3] hover:border-[#D9820B]/55 transition-all duration-300 ease-out flex flex-col h-full overflow-hidden shadow-[0_1px_4px_rgba(20,20,18,0.03)] hover:shadow-[0_12px_28px_rgba(20,20,18,0.08)] hover:-translate-y-0.5">
      {/* Studio Image Stage */}
      <div className="relative h-48 sm:h-52 bg-[#F6F6F4] px-6 pt-5 pb-4 flex items-center justify-center overflow-hidden">
        <span className="absolute top-3.5 left-3.5 z-10 px-2.5 py-0.5 rounded-md bg-white/95 border border-[#E8E7E3] text-[11px] font-semibold text-[#595954]">
          {category}
        </span>

        <div className="relative w-full h-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]">
          <Image
            src={activeImageUrl}
            alt={
              activeColorName
                ? `${car.name} warna ${activeColorName}`
                : car.name
            }
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-contain drop-shadow-[0_10px_16px_rgba(20,20,18,0.14)]"
          />
        </div>
      </div>

      {/* Details */}
      <div className="p-5 flex flex-col grow">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-lg font-bold text-[#141412] tracking-tight group-hover:text-[#B86A00] transition-colors">
            {car.name}
          </h3>
        </div>

        {/* Color Variants */}
        {colorVariants.length > 1 ? (
          <div
            className="mt-2.5 flex flex-wrap items-center gap-1.5"
            role="group"
            aria-label={`Pilihan warna ${car.name}`}
          >
            {colorVariants.map((variant, idx) => {
              const active = idx === safeIdx;
              return (
                <button
                  key={variant.name}
                  type="button"
                  onClick={() => setSelectedColorIdx(idx)}
                  aria-pressed={active}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                    active
                      ? "border-[#141412] bg-[#141412] text-white shadow-[0_2px_8px_rgba(20,20,18,0.12)]"
                      : "border-[#E3E2DD] bg-[#F8F8F6] text-[#4A4944] hover:border-[#B8B6AF] hover:bg-white"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-2.5 h-2.5 rounded-full shrink-0 border ${
                      active ? "border-white/45" : "border-black/20"
                    }`}
                    style={{ backgroundColor: variant.swatch }}
                  />
                  {variant.name}
                </button>
              );
            })}
          </div>
        ) : colorVariants.length === 1 ? (
          <div className="mt-2.5 flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border border-[#E6E5E0] bg-[#F8F8F6] text-[#4A4944]">
              <span
                aria-hidden="true"
                className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                style={{ backgroundColor: colorVariants[0].swatch }}
              />
              Warna {colorVariants[0].name}
            </span>
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#595954]">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F6F6F4]">
            <Clock className="w-3.5 h-3.5 text-[#D9820B]" />
            {car.duration}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg ${
              isWithDriver
                ? "bg-[#FEF5E4] text-[#965500] font-medium"
                : "bg-[#F6F6F4]"
            }`}
          >
            {isWithDriver ? (
              <UserCheck className="w-3.5 h-3.5" />
            ) : (
              <KeyRound className="w-3.5 h-3.5 text-[#7A7973]" />
            )}
            {isWithDriver ? "Dengan Supir" : "Lepas Kunci"}
          </span>
        </div>

        <div className="mt-auto pt-5 border-t border-[#F0EFEA] flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-[#7A7973]">Mulai dari</p>
            <p className="text-xl font-extrabold text-[#141412] tabular-nums tracking-tight leading-tight mt-0.5">
              {formatRupiah(car.price)}
              <span className="text-xs font-medium text-[#7A7973]"> /hari</span>
            </p>
          </div>

          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="h-10 px-4 rounded-xl bg-[#141412] hover:bg-[#D9820B] active:scale-[0.96] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-all shrink-0"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Pesan
          </a>
        </div>
      </div>
    </article>
  );
}
