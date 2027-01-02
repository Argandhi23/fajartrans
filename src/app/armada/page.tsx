import type { Metadata } from "next";
import { Suspense } from "react";
import ArmadaCatalogClient from "@/components/shared/ArmadaCatalogClient";
import { loadPublicCatalogCars } from "@/lib/public-catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Katalog Armada",
  description:
    "Daftar lengkap armada sewa mobil Fajar Trans Madiun sesuai warna unit asli: City Car (New Brio MT/AT, Brio AT), MPV (All New Avanza, Avanza Veloz FC, All New Xenia, Xenia FC, Innova Reborn), dan Minibus (Hiace Premio & Hiace Commuter).",
};

export default async function ArmadaPage() {
  const cars = await loadPublicCatalogCars();

  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <ArmadaCatalogClient cars={cars} />
    </Suspense>
  );
}
