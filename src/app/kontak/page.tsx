import type { Metadata } from "next";
import KontakClient from "@/components/shared/KontakClient";
import { loadPublicCatalogCars } from "@/lib/public-catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kontak & Lokasi Garasi",
  description:
    "Hubungi Fajar Trans Madiun 24 jam via WhatsApp, cek ketersediaan jadwal sewa mobil, atau kunjungi garasi utama di Tempursari, Kec. Wungu, Kabupaten Madiun.",
};

export default async function KontakPage() {
  const cars = await loadPublicCatalogCars();
  return <KontakClient cars={cars} />;
}
