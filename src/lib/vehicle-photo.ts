import { carList } from "@/lib/data";
import type { Car, CarCategory } from "@/types";

/**
 * Resolves a vehicle display name to its matching showroom photo in /public/images/cars/.
 * Shared safely between public pages and the /admin Armada list.
 */
export function resolveVehiclePhoto(name: string): string {
  const lower = (name || "").toLowerCase();
  const exact = carList.find((c) => c.name.toLowerCase() === lower);
  if (exact) return exact.imageUrl;

  const partial = carList.find(
    (c) =>
      lower.includes(c.name.toLowerCase()) ||
      c.name.toLowerCase().includes(lower)
  );
  if (partial) return partial.imageUrl;

  if (lower.includes("innova")) return "/images/cars/innova-reborn.png";
  if (lower.includes("avanza")) return "/images/cars/all-new-avanza.png";
  if (lower.includes("xenia")) return "/images/cars/xenia-all-new.png";
  if (lower.includes("ertiga")) return "/images/cars/new-ertiga.png";
  if (lower.includes("brio") && lower.includes("at"))
    return "/images/cars/at.png";
  if (lower.includes("brio")) return "/images/cars/brio-mt.png";
  if (lower.includes("agya")) return "/images/cars/agya.png";
  if (lower.includes("ayla")) return "/images/cars/new-ayla.png";
  if (lower.includes("premio")) return "/images/cars/premio.png";
  if (lower.includes("hiace")) return "/images/cars/commuter.png";
  if (lower.includes("elf")) return "/images/cars/elf-long.png";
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
    lower.includes("elf") ||
    (car.duration || "").toLowerCase().includes("driver")
  ) {
    return "Minibus";
  }
  if (
    lower.includes("brio") ||
    lower.includes("agya") ||
    lower.includes("ayla")
  ) {
    return "City Car";
  }
  return "MPV";
}
