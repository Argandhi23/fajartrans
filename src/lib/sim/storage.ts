import { createEmptyRentalData } from "./logic";
import type {
  ArmadaItem,
  RentalData,
  SewaItem,
  StorageMode,
} from "./types";

interface SupabaseConfig {
  url: string;
  serviceRoleKey: string;
}

interface VehicleRow {
  id: string;
  nama: string;
  plat_nomor: string;
  kategori: ArmadaItem["kategori"];
  tipe_default: ArmadaItem["tipeDefault"];
  tarif_harian: number;
  kondisi: ArmadaItem["kondisi"];
  catatan: string;
  created_at: string;
}

interface RentalRow {
  id: string;
  armada_id: string;
  nama_penyewa: string;
  no_wa: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  durasi_hari: number;
  tipe_sewa: SewaItem["tipeSewa"];
  tarif_harian: number;
  biaya_tambahan: number;
  diskon_nominal: number;
  total_biaya: number;
  jumlah_bayar: number;
  status: SewaItem["status"];
  tujuan: string;
  catatan: string;
  created_at: string;
  updated_at: string;
}

function getSupabaseConfig(): SupabaseConfig | null {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!url || !serviceRoleKey) return null;
  return { url, serviceRoleKey };
}

export function getStorageMode(): StorageMode {
  return getSupabaseConfig() ? "supabase" : "local";
}

function toArmadaItem(row: VehicleRow): ArmadaItem {
  return {
    id: row.id,
    nama: row.nama,
    platNomor: row.plat_nomor ?? "",
    kategori: row.kategori,
    tipeDefault: row.tipe_default,
    tarifHarian: Number(row.tarif_harian),
    kondisi: row.kondisi,
    catatan: row.catatan ?? "",
    createdAt: row.created_at,
  };
}

function toVehicleRow(item: ArmadaItem): VehicleRow {
  return {
    id: item.id,
    nama: item.nama,
    plat_nomor: item.platNomor,
    kategori: item.kategori,
    tipe_default: item.tipeDefault,
    tarif_harian: item.tarifHarian,
    kondisi: item.kondisi,
    catatan: item.catatan,
    created_at: item.createdAt,
  };
}

function toSewaItem(row: RentalRow): SewaItem {
  return {
    id: row.id,
    armadaId: row.armada_id,
    namaPenyewa: row.nama_penyewa,
    noWa: row.no_wa ?? "",
    tanggalMulai: String(row.tanggal_mulai).slice(0, 10),
    tanggalSelesai: String(row.tanggal_selesai).slice(0, 10),
    durasiHari: Number(row.durasi_hari),
    tipeSewa: row.tipe_sewa,
    tarifHarian: Number(row.tarif_harian),
    biayaTambahan: Number(row.biaya_tambahan ?? 0),
    diskonNominal: Number(row.diskon_nominal ?? 0),
    totalBiaya: Number(row.total_biaya),
    jumlahBayar: Number(row.jumlah_bayar ?? 0),
    status: row.status,
    tujuan: row.tujuan ?? "",
    catatan: row.catatan ?? "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toRentalRow(item: SewaItem): RentalRow {
  return {
    id: item.id,
    armada_id: item.armadaId,
    nama_penyewa: item.namaPenyewa,
    no_wa: item.noWa,
    tanggal_mulai: item.tanggalMulai,
    tanggal_selesai: item.tanggalSelesai,
    durasi_hari: item.durasiHari,
    tipe_sewa: item.tipeSewa,
    tarif_harian: item.tarifHarian,
    biaya_tambahan: item.biayaTambahan,
    diskon_nominal: item.diskonNominal,
    total_biaya: item.totalBiaya,
    jumlah_bayar: item.jumlahBayar,
    status: item.status,
    tujuan: item.tujuan,
    catatan: item.catatan,
    created_at: item.createdAt,
    updated_at: item.updatedAt,
  };
}

async function supabaseFetch<T>(
  config: SupabaseConfig,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(`${config.url}/rest/v1/${path}`, {
      ...init,
      cache: "no-store",
      signal: controller.signal,
      headers: {
        apikey: config.serviceRoleKey,
        Authorization: `Bearer ${config.serviceRoleKey}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      if (res.status === 404 || detail.includes("PGRST205")) {
        throw new Error(
          "Tabel database belum dibuat di Supabase. Jalankan supabase/schema.sql di SQL Editor."
        );
      }
      throw new Error(
        `Gagal menghubungi database (${res.status}): ${detail.slice(0, 160)}`
      );
    }
    const text = await res.text();
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export async function loadServerRentalData(): Promise<{
  storageMode: StorageMode;
  data: RentalData;
  error?: string;
}> {
  const config = getSupabaseConfig();
  if (!config) {
    return { storageMode: "local", data: createEmptyRentalData() };
  }

  try {
    const [vehicles, rentals] = await Promise.all([
      supabaseFetch<VehicleRow[]>(
        config,
        "sim_vehicles?select=*&order=created_at.asc,id.asc"
      ),
      supabaseFetch<RentalRow[]>(
        config,
        "sim_rentals?select=*&order=tanggal_mulai.desc,id.desc"
      ),
    ]);

    return {
      storageMode: "supabase",
      data: {
        version: 2,
        updatedAt: new Date().toISOString(),
        armada: (vehicles ?? []).map(toArmadaItem),
        sewa: (rentals ?? []).map(toSewaItem),
      },
    };
  } catch (err) {
    return {
      storageMode: "supabase",
      data: createEmptyRentalData(),
      error:
        err instanceof Error
          ? err.message
          : "Gagal memuat data dari database cloud.",
    };
  }
}

export async function persistArmadaToSupabase(item: ArmadaItem): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  await supabaseFetch(config, "sim_vehicles?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify([toVehicleRow(item)]),
  });
}

export async function persistArmadaBatchToSupabase(
  items: ArmadaItem[]
): Promise<void> {
  const config = getSupabaseConfig();
  if (!config || items.length === 0) return;
  await supabaseFetch(config, "sim_vehicles?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(items.map(toVehicleRow)),
  });
}

export async function deleteArmadaFromSupabase(id: string): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  await supabaseFetch(
    config,
    `sim_vehicles?id=eq.${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    }
  );
}

export async function persistSewaToSupabase(item: SewaItem): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  await supabaseFetch(config, "sim_rentals?on_conflict=id", {
    method: "POST",
    headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify([toRentalRow(item)]),
  });
}

export async function deleteSewaFromSupabase(id: string): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;
  await supabaseFetch(
    config,
    `sim_rentals?id=eq.${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    }
  );
}

export async function replaceAllDataInSupabase(
  data: RentalData
): Promise<void> {
  const config = getSupabaseConfig();
  if (!config) return;

  // Hapus anak (sim_rentals) terlebih dahulu agar tidak melanggar FK
  await supabaseFetch(config, "sim_rentals?id=not.is.null", {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
  await supabaseFetch(config, "sim_vehicles?id=not.is.null", {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });

  if (data.armada.length > 0) {
    await supabaseFetch(config, "sim_vehicles", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(data.armada.map(toVehicleRow)),
    });
  }
  if (data.sewa.length > 0) {
    await supabaseFetch(config, "sim_rentals", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify(data.sewa.map(toRentalRow)),
    });
  }
}
