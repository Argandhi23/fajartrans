import { Car, CarColorVariant, CompanyInfo } from "../types";
import { resolveColorSwatch, resolveVehiclePhoto } from "./vehicle-photo";

export const companyInfo: CompanyInfo = {
  name: "Fajar Trans Madiun",
  email: "Fajartric@gmail.com",
  whatsapp: "628977312135", // Gunakan 62 untuk link WA nanti
  tiktok: "Fajar Trans Madiun",
  services: ["Paket wisata", "Jemput bandara", "Ziaroh wali"],
};

function makeColorVariants(
  name: string,
  entries: Array<{ color: string; unitCount: number }>
): CarColorVariant[] {
  return entries.map(({ color, unitCount }) => ({
    name: color,
    swatch: resolveColorSwatch(color),
    imageUrl: resolveVehiclePhoto(name, color),
    unitCount,
  }));
}

function makeCatalogCar(input: {
  id: string;
  name: string;
  price: number;
  duration: string;
  category: "City Car" | "MPV" | "Minibus";
  colors: Array<{ color: string; unitCount: number }>;
}): Car {
  const variants = makeColorVariants(input.name, input.colors);
  const primary = variants[0];
  const unitCount = variants.reduce((sum, item) => sum + item.unitCount, 0);

  return {
    id: input.id,
    name: input.name,
    price: input.price,
    duration: input.duration,
    imageUrl: primary?.imageUrl ?? resolveVehiclePhoto(input.name),
    category: input.category,
    color: primary?.name,
    colors: variants,
    unitCount,
  };
}

/**
 * Public-safe fallback fleet catalog (10 models, 15 units, zero plate numbers).
 * When Supabase is connected, live fleet records in public.vehicles override this list.
 */
export const carList: Car[] = [
  // --- KELAS CITY CAR & HATCHBACK ---
  makeCatalogCar({
    id: "new-brio-mt",
    name: "New Brio MT",
    price: 300000,
    duration: "24 Jam",
    category: "City Car",
    colors: [
      { color: "Putih", unitCount: 1 },
      { color: "Merah", unitCount: 1 },
    ],
  }),
  makeCatalogCar({
    id: "new-brio-at",
    name: "New Brio AT",
    price: 300000,
    duration: "24 Jam",
    category: "City Car",
    colors: [{ color: "Lemon", unitCount: 1 }],
  }),
  makeCatalogCar({
    id: "brio-at",
    name: "Brio AT",
    price: 300000,
    duration: "24 Jam",
    category: "City Car",
    colors: [{ color: "Kuning", unitCount: 2 }],
  }),

  // --- KELAS MPV (Keluarga) ---
  makeCatalogCar({
    id: "all-new-avanza-at",
    name: "All New Avanza AT",
    price: 350000,
    duration: "24 Jam",
    category: "MPV",
    colors: [{ color: "Hitam", unitCount: 2 }],
  }),
  makeCatalogCar({
    id: "all-new-xenia-mt",
    name: "All New Xenia MT",
    price: 350000,
    duration: "24 Jam",
    category: "MPV",
    colors: [{ color: "Putih", unitCount: 1 }],
  }),
  makeCatalogCar({
    id: "avanza-veloz-fc-mt",
    name: "Avanza Veloz FC MT",
    price: 350000,
    duration: "24 Jam",
    category: "MPV",
    colors: [{ color: "Putih", unitCount: 1 }],
  }),
  makeCatalogCar({
    id: "xenia-fc-mt",
    name: "Xenia FC MT",
    price: 350000,
    duration: "24 Jam",
    category: "MPV",
    colors: [{ color: "Putih", unitCount: 1 }],
  }),
  makeCatalogCar({
    id: "innova-reborn-at",
    name: "Innova Reborn AT",
    price: 600000,
    duration: "24 Jam",
    category: "MPV",
    colors: [
      { color: "Hitam", unitCount: 2 },
      { color: "Putih", unitCount: 1 },
    ],
  }),

  // --- KELAS MINIBUS / ROMBONGAN (Dengan Supir) ---
  makeCatalogCar({
    id: "hiace-commuter",
    name: "Hiace Commuter",
    price: 1200000,
    duration: "Day + Driver",
    category: "Minibus",
    colors: [{ color: "Silver", unitCount: 1 }],
  }),
  makeCatalogCar({
    id: "hiace-premio",
    name: "Hiace Premio",
    price: 1500000,
    duration: "Day + Driver",
    category: "Minibus",
    colors: [{ color: "Putih", unitCount: 1 }],
  }),
];

// Fungsi pembantu untuk memformat Rupiah
export const formatRupiah = (angka: number) => {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(angka);
};
