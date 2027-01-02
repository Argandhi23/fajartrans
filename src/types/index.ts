export type CarCategory = "City Car" | "MPV" | "Minibus";

export interface Car {
  id: string;
  name: string;
  price: number;
  duration: string; // "24 Jam" atau "Day + Driver"
  imageUrl: string;
  category?: CarCategory;
}

export interface CompanyInfo {
  name: string;
  email: string;
  whatsapp: string;
  tiktok: string;
  services: string[];
}
