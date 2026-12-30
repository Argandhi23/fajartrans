import { NextRequest, NextResponse } from "next/server";
import { carList } from "@/lib/data";
import {
  createEmptyRentalData,
  deleteArmada,
  deleteKontrak,
  deleteSewa,
  importCatalogArmada,
  parseBackupJson,
  recordKontrakPayment,
  recordSewaPayment,
  saveArmada,
  saveKontrak,
  saveSewa,
  toggleArmadaKondisi,
  updateKontrakStatus,
  updateSewaStatus,
} from "@/lib/sim";
import type {
  ArmadaInput,
  ArmadaKondisi,
  KontrakInput,
  KontrakStatus,
  SewaInput,
  SewaStatus,
} from "@/lib/sim";
import { SIM_SESSION_COOKIE, verifySessionToken } from "@/lib/sim/auth";
import {
  deleteArmadaFromSupabase,
  deleteKontrakFromSupabase,
  deleteSewaFromSupabase,
  getStorageMode,
  loadServerRentalData,
  persistArmadaBatchToSupabase,
  persistArmadaToSupabase,
  persistKontrakToSupabase,
  persistSewaToSupabase,
  replaceAllDataInSupabase,
} from "@/lib/sim/storage";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_CACHE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
};

function requireAuth(request: NextRequest) {
  const token = request.cookies.get(SIM_SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

export async function GET(request: NextRequest) {
  const session = requireAuth(request);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak. Silakan masuk terlebih dahulu." },
      { status: 401, headers: NO_CACHE_HEADERS }
    );
  }

  const loaded = await loadServerRentalData();
  return NextResponse.json(
    {
      ok: !loaded.error,
      storageMode: loaded.storageMode,
      data: loaded.data,
      error: loaded.error,
      serverTimestamp: new Date().toISOString(),
    },
    { status: loaded.error ? 500 : 200, headers: NO_CACHE_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  const session = requireAuth(request);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak. Silakan masuk terlebih dahulu." },
      { status: 401, headers: NO_CACHE_HEADERS }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Body request harus berupa JSON yang valid." },
      { status: 400, headers: NO_CACHE_HEADERS }
    );
  }

  if (typeof rawBody !== "object" || rawBody === null || Array.isArray(rawBody)) {
    return NextResponse.json(
      { ok: false, error: "Body request harus berupa objek JSON yang valid." },
      { status: 400, headers: NO_CACHE_HEADERS }
    );
  }

  const body = rawBody as Record<string, unknown>;
  const action = typeof body.action === "string" ? body.action : "";

  if (action === "validate-backup") {
    const backupJson =
      typeof body.backupJson === "string" ? body.backupJson : "";
    if (!backupJson.trim()) {
      return NextResponse.json(
        { ok: false, error: "Isi file cadangan kosong." },
        { status: 400, headers: NO_CACHE_HEADERS }
      );
    }
    const result = parseBackupJson(backupJson);
    return NextResponse.json(result, {
      status: result.ok ? 200 : 422,
      headers: NO_CACHE_HEADERS,
    });
  }

  const mode = getStorageMode();
  if (mode !== "supabase") {
    return NextResponse.json(
      {
        ok: false,
        storageMode: "local",
        error:
          "Database cloud belum dihubungkan. Penyimpanan sedang berjalan secara lokal di browser.",
      },
      { status: 400, headers: NO_CACHE_HEADERS }
    );
  }

  const loaded = await loadServerRentalData();
  if (loaded.error) {
    return NextResponse.json(
      { ok: false, storageMode: "supabase", error: loaded.error },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }

  const current = loaded.data;

  try {
    if (action === "save-armada") {
      const input = body.input as ArmadaInput;
      if (!input || typeof input !== "object") {
        return NextResponse.json(
          { ok: false, error: "Data mobil tidak valid." },
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }
      const res = saveArmada(current, input);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error, field: res.field },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      await persistArmadaToSupabase(res.data.item);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "toggle-armada") {
      const armadaId = typeof body.armadaId === "string" ? body.armadaId : "";
      const kondisi = body.kondisi as ArmadaKondisi;
      const res = toggleArmadaKondisi(current, armadaId, kondisi);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      const updated = res.data.armada.find((a) => a.id === armadaId);
      if (updated) await persistArmadaToSupabase(updated);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "delete-armada") {
      const armadaId = typeof body.armadaId === "string" ? body.armadaId : "";
      const res = deleteArmada(current, armadaId);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      await deleteArmadaFromSupabase(armadaId);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "import-catalog") {
      const result = importCatalogArmada(current, carList);
      const existingIds = new Set(current.armada.map((a) => a.id));
      const added = result.data.armada.filter((a) => !existingIds.has(a.id));
      await persistArmadaBatchToSupabase(added);
      return NextResponse.json(
        {
          ok: true,
          storageMode: "supabase",
          addedCount: result.addedCount,
          data: result.data,
        },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "save-sewa") {
      const input = body.input as SewaInput;
      if (!input || typeof input !== "object") {
        return NextResponse.json(
          { ok: false, error: "Data sewa tidak valid." },
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }
      const res = saveSewa(current, input);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error, field: res.field },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      await persistSewaToSupabase(res.data.item);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "update-sewa-status") {
      const sewaId = typeof body.sewaId === "string" ? body.sewaId : "";
      const status = body.status as SewaStatus;
      const res = updateSewaStatus(current, sewaId, status);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      const updated = res.data.sewa.find((s) => s.id === sewaId);
      if (updated) await persistSewaToSupabase(updated);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "record-payment") {
      const sewaId = typeof body.sewaId === "string" ? body.sewaId : "";
      const jumlahBayar = Number(body.jumlahBayar);
      const res = recordSewaPayment(current, sewaId, jumlahBayar);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      const updated = res.data.sewa.find((s) => s.id === sewaId);
      if (updated) await persistSewaToSupabase(updated);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "delete-sewa") {
      const sewaId = typeof body.sewaId === "string" ? body.sewaId : "";
      const res = deleteSewa(current, sewaId);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      await deleteSewaFromSupabase(sewaId);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "save-kontrak") {
      const input = body.input as KontrakInput;
      if (!input || typeof input !== "object") {
        return NextResponse.json(
          { ok: false, error: "Data kontrak tidak valid." },
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }
      const res = saveKontrak(current, input);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error, field: res.field },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      await persistKontrakToSupabase(res.data.item);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "update-kontrak-status") {
      const kontrakId =
        typeof body.kontrakId === "string" ? body.kontrakId : "";
      const status = body.status as KontrakStatus;
      const res = updateKontrakStatus(current, kontrakId, status);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      const updated = res.data.kontrak.find((k) => k.id === kontrakId);
      if (updated) await persistKontrakToSupabase(updated);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "record-kontrak-payment") {
      const kontrakId =
        typeof body.kontrakId === "string" ? body.kontrakId : "";
      const jumlahBayar = Number(body.jumlahBayar);
      const res = recordKontrakPayment(current, kontrakId, jumlahBayar);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      const updated = res.data.kontrak.find((k) => k.id === kontrakId);
      if (updated) await persistKontrakToSupabase(updated);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "delete-kontrak") {
      const kontrakId =
        typeof body.kontrakId === "string" ? body.kontrakId : "";
      const res = deleteKontrak(current, kontrakId);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      await deleteKontrakFromSupabase(kontrakId);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "restore-backup") {
      const backupJson =
        typeof body.backupJson === "string" ? body.backupJson : "";
      const parsed = parseBackupJson(backupJson);
      if (!parsed.ok) {
        return NextResponse.json(
          { ok: false, error: parsed.error },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      await replaceAllDataInSupabase(parsed.data);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: parsed.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "reset-all") {
      const empty = createEmptyRentalData();
      await replaceAllDataInSupabase(empty);
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: empty },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    return NextResponse.json(
      { ok: false, error: "Aksi tidak dikenali." },
      { status: 400, headers: NO_CACHE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        storageMode: "supabase",
        error:
          err instanceof Error
            ? err.message
            : "Terjadi kesalahan saat menyimpan ke database.",
      },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
