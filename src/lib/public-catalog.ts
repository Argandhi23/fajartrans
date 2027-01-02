import { carList } from "@/lib/data";
import { resolveVehiclePhoto } from "@/lib/vehicle-photo";
import type { Car } from "@/types";

interface PublicVehicleRow {
  id: string;
  nama: string;
  kategori: "City Car" | "MPV" | "Minibus";
  tipe_default: "Lepas Kunci" | "Dengan Supir";
  tarif_harian: number;
  kondisi: "Siap" | "Servis";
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
      `${url}/rest/v1/vehicles?select=id,nama,kategori,tipe_default,tarif_harian,kondisi&kondisi=eq.Siap&order=tarif_harian.asc,nama.asc`,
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

    const seen = new Set<string>();
    const mapped: Car[] = [];
    for (const row of rows) {
      const dedupKey = `${row.nama.trim().toLowerCase()}|${row.tipe_default}|${row.tarif_harian}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      mapped.push({
        id: row.id,
        name: row.nama,
        price: Number(row.tarif_harian),
        duration:
          row.tipe_default === "Dengan Supir" ? "Day + Driver" : "24 Jam",
        imageUrl: resolveVehiclePhoto(row.nama),
        category: row.kategori,
      });
    }
    return mapped.length > 0 ? mapped : carList;
  } catch {
    return carList;
  } finally {
    clearTimeout(timeout);
  }
}
