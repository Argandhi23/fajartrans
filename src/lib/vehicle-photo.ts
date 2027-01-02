import type { Car, CarCategory } from "../types";

export interface VehicleColorOption {
  name: string;
  swatch: string;
  lightBorder?: boolean;
}

export const VEHICLE_COLOR_OPTIONS: readonly VehicleColorOption[] = [
  { name: "Putih", swatch: "#F7F7F5", lightBorder: true },
  { name: "Hitam", swatch: "#1A1A1D" },
  { name: "Merah", swatch: "#C81D25" },
  { name: "Lemon", swatch: "#C4D128", lightBorder: true },
  { name: "Kuning", swatch: "#F2B705", lightBorder: true },
  { name: "Silver", swatch: "#C5C9CF", lightBorder: true },
  { name: "Abu-abu", swatch: "#6E7278" },
] as const;

const COLOR_ALIAS_MAP: ReadonlyArray<[string, string]> = [
  ["putih", "Putih"],
  ["white", "Putih"],
  ["hitam", "Hitam"],
  ["black", "Hitam"],
  ["merah", "Merah"],
  ["red", "Merah"],
  ["lemon", "Lemon"],
  ["lime", "Lemon"],
  ["kuning", "Kuning"],
  ["yellow", "Kuning"],
  ["silver", "Silver"],
  ["perak", "Silver"],
  ["abu", "Abu-abu"],
  ["grey", "Abu-abu"],
  ["gray", "Abu-abu"],
];

const SWATCH_BY_LOWER = new Map<string, VehicleColorOption>(
  VEHICLE_COLOR_OPTIONS.map((opt) => [opt.name.toLowerCase(), opt])
);

/**
 * Normalizes Indonesian/English color labels into a clean display name.
 * Preserves custom colors (e.g. "Biru Tua") cleanly while standardizing presets.
 */
export function normalizeVehicleColor(
  rawColor?: string,
  fallbackText?: string
): string {
  const direct = (rawColor || "").trim();
  if (direct) {
    const lower = direct.toLowerCase();
    for (const [needle, canonical] of COLOR_ALIAS_MAP) {
      if (lower.includes(needle)) return canonical;
    }
    return direct.charAt(0).toUpperCase() + direct.slice(1);
  }

  const fallback = (fallbackText || "").trim().toLowerCase();
  if (fallback) {
    for (const [needle, canonical] of COLOR_ALIAS_MAP) {
      if (fallback.includes(needle)) return canonical;
    }
  }
  return "";
}

export function resolveColorOption(color?: string): VehicleColorOption {
  const normalized = normalizeVehicleColor(color);
  const found = SWATCH_BY_LOWER.get(normalized.toLowerCase());
  if (found) return found;
  return {
    name: normalized || "Standar",
    swatch: "#D4D3CE",
    lightBorder: true,
  };
}

export function resolveColorSwatch(color?: string): string {
  return resolveColorOption(color).swatch;
}

/**
 * Resolves a vehicle display name and optional color to its matching studio cutout in /public/images/cars/.
 * Shared safely between public catalog pages and the /admin Armada list.
 */
export function resolveVehiclePhoto(name: string, color?: string): string {
  const lower = (name || "").toLowerCase();
  const colorLower = normalizeVehicleColor(color, name).toLowerCase();

  if (lower.includes("innova") || lower.includes("inova")) {
    if (colorLower.includes("putih")) {
      return "/images/cars/innova-reborn-putih.webp";
    }
    return "/images/cars/innova-reborn-hitam.webp";
  }

  if (lower.includes("veloz") || (lower.includes("avanza") && lower.includes("fc"))) {
    return "/images/cars/avanza-veloz-fc-putih.webp";
  }

  if (lower.includes("avanza")) {
    return "/images/cars/all-new-avanza-hitam.webp";
  }

  if (lower.includes("xenia") && lower.includes("fc")) {
    return "/images/cars/xenia-fc-putih.webp";
  }

  if (lower.includes("xenia")) {
    return "/images/cars/all-new-xenia-putih.webp";
  }

  if (lower.includes("brio")) {
    if (colorLower.includes("merah")) return "/images/cars/new-brio-merah.webp";
    if (colorLower.includes("lemon")) return "/images/cars/new-brio-lemon.webp";
    if (colorLower.includes("kuning")) return "/images/cars/brio-kuning.webp";
    if (colorLower.includes("putih")) return "/images/cars/new-brio-putih.webp";
    if (lower.includes("new") && lower.includes("at")) {
      return "/images/cars/new-brio-lemon.webp";
    }
    if (lower.includes("new")) {
      return "/images/cars/new-brio-putih.webp";
    }
    if (lower.includes("at")) {
      return "/images/cars/brio-kuning.webp";
    }
    return "/images/cars/new-brio-putih.webp";
  }

  if (lower.includes("premio")) {
    return "/images/cars/hiace-premio-putih.webp";
  }

  if (
    lower.includes("hiace") ||
    lower.includes("commuter") ||
    lower.includes("comutter")
  ) {
    return "/images/cars/hiace-commuter-silver.webp";
  }

  return "/rent.png";
}

/**
 * Resolves vehicle category prioritizing the explicit category stored in Supabase,
 * with a deterministic fallback by vehicle name/duration.
 */
export function resolveCarCategory(
  car: Pick<Car, "name" | "duration" | "category">
): CarCategory {
  if (
    car.category === "City Car" ||
    car.category === "MPV" ||
    car.category === "Minibus"
  ) {
    return car.category;
  }
  const lower = (car.name || "").toLowerCase();
  if (
    lower.includes("hiace") ||
    lower.includes("premio") ||
    lower.includes("commuter") ||
    lower.includes("comutter") ||
    (car.duration || "").toLowerCase().includes("driver")
  ) {
    return "Minibus";
  }
  if (lower.includes("brio")) {
    return "City Car";
  }
  return "MPV";
}
