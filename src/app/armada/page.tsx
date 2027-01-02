import type { Metadata } from "next";
import { Suspense } from "react";
import ArmadaCatalogClient from "@/components/shared/ArmadaCatalogClient";
import { loadPublicCatalogCars } from "@/lib/public-catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Katalog Armada",
  description:
    "Daftar lengkap armada sewa mobil Fajar Trans Madiun: City Car (Brio, Agya, Ayla), MPV (Avanza, Xenia, Ertiga, Innova Reborn), dan Minibus (Hiace, Elf Long).",
};

export default async function ArmadaPage() {
  const cars = await loadPublicCatalogCars();

  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <ArmadaCatalogClient cars={cars} />
    </Suspense>
  );
}
