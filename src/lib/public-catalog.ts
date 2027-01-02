import { carList } from "./data";
import {
  normalizeVehicleColor,
  resolveColorSwatch,
  resolveVehiclePhoto,
} from "./vehicle-photo";
import type { Car, CarColorVariant } from "../types";

export interface PublicVehicleRow {
  id: string;
  nama: string;
  warna?: string | null;
  kategori: "City Car" | "MPV" | "Minibus";
  tipe_default: "Lepas Kunci" | "Dengan Supir";
  tarif_harian: number;
  kondisi: "Siap" | "Servis";
}

/**
 * Groups physical vehicle rows (from Supabase) into clean public catalog models
 * with interactive color variants, without ever exposing plate numbers or internal notes.
 */
export function groupPublicVehiclesToCatalog(rows: PublicVehicleRow[]): Car[] {
  const groups = new Map<
    string,
    {
      car: Car;
      colorMap: Map<string, CarColorVariant>;
      totalUnits: number;
    }
  >();

  for (const row of rows) {
    if (row.kondisi !== "Siap") continue;
    const cleanName = row.nama.trim();
    const price = Number(row.tarif_harian);
    const groupKey = `${cleanName.toLowerCase()}|${row.tipe_default}|${price}`;
    const normalizedColor = normalizeVehicleColor(row.warna ?? "", cleanName);
    const colorName = normalizedColor || "Standar";
    const colorKey = colorName.toLowerCase();

    let group = groups.get(groupKey);
    if (!group) {
      group = {
        car: {
          id: row.id,
          name: cleanName,
          price,
          duration:
            row.tipe_default === "Dengan Supir" ? "Day + Driver" : "24 Jam",
          imageUrl: resolveVehiclePhoto(cleanName, normalizedColor),
          category: row.kategori,
          color: normalizedColor || undefined,
          colors: [],
          unitCount: 0,
        },
        colorMap: new Map<string, CarColorVariant>(),
        totalUnits: 0,
      };
      groups.set(groupKey, group);
    }

    group.totalUnits += 1;

    if (normalizedColor) {
      const existingVariant = group.colorMap.get(colorKey);
      if (existingVariant) {
        existingVariant.unitCount += 1;
      } else {
        group.colorMap.set(colorKey, {
          name: normalizedColor,
          swatch: resolveColorSwatch(normalizedColor),
          imageUrl: resolveVehiclePhoto(cleanName, normalizedColor),
          unitCount: 1,
        });
      }
    }
  }

  const result: Car[] = [];
  for (const entry of groups.values()) {
    const colors = Array.from(entry.colorMap.values());
    const primary = colors[0];
    result.push({
      ...entry.car,
      imageUrl: primary?.imageUrl ?? entry.car.imageUrl,
      color: primary?.name ?? entry.car.color,
      colors: colors.length > 0 ? colors : undefined,
      unitCount: entry.totalUnits,
    });
  }

  return result;
}

/**
 * Loads public-safe fleet catalog on the server only.
 * Explicitly selects ONLY non-sensitive public fields (never plat_nomor, catatan, rentals, or contracts).
 * Uses fresh fetch so changes saved in /admin -> Armada reflect immediately on /, /armada, and /kontak.
 */
export async function loadPublicCatalogCars(): Promise<Car[]> {
  const url = (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const secretKey = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ""
  ).trim();

  if (!url || !secretKey) {
    return carList;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  const authHeaders: Record<string, string> = secretKey.startsWith("sb_")
    ? { apikey: secretKey }
    : { apikey: secretKey, Authorization: `Bearer ${secretKey}` };
  try {
    const res = await fetch(
      `${url}/rest/v1/vehicles?select=id,nama,warna,kategori,tipe_default,tarif_harian,kondisi&kondisi=eq.Siap&order=tarif_harian.asc,id.asc`,
      {
        cache: "no-store",
        signal: controller.signal,
        headers: {
          ...authHeaders,
          Accept: "application/json",
        },
      }
    );
    if (!res.ok) return carList;

    const rows = (await res.json()) as PublicVehicleRow[];
    if (!Array.isArray(rows) || rows.length === 0) {
      return carList;
    }

    const mapped = groupPublicVehiclesToCatalog(rows);
    return mapped.length > 0 ? mapped : carList;
  } catch {
    return carList;
  } finally {
    clearTimeout(timeout);
  }
}
