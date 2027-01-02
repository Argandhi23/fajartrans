export type CarCategory = "City Car" | "MPV" | "Minibus";

export interface CarColorVariant {
  name: string;
  swatch: string;
  imageUrl: string;
  unitCount: number;
}

export interface Car {
  id: string;
  name: string;
  price: number;
  duration: string; // "24 Jam" atau "Day + Driver"
  imageUrl: string;
  category?: CarCategory;
  color?: string;
  colors?: CarColorVariant[];
  unitCount?: number;
}

export interface CompanyInfo {
  name: string;
  email: string;
  whatsapp: string;
  tiktok: string;
  services: string[];
}
