import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { carList } from "@/lib/data";
import {
  deleteArmada,
  deleteKontrak,
  deleteSewa,
  importCatalogArmada,
  recordKontrakPayment,
  recordSewaPayment,
  saveArmada,
  saveInvoiceSettings,
  saveKontrak,
  saveSewa,
  toggleArmadaKondisi,
  updateKontrakStatus,
  updateSewaStatus,
} from "@/lib/admin";
import type {
  ArmadaInput,
  ArmadaKondisi,
  InvoiceSettingsInput,
  KontrakInput,
  KontrakStatus,
  SewaInput,
  SewaStatus,
} from "@/lib/admin";
import {
  ADMIN_SESSION_COOKIE,
  isJsonContentType,
  verifySameOriginRequest,
} from "@/lib/admin/auth";
import {
  getClientIpHash,
  NO_CACHE_HEADERS,
  readJsonBodyWithLimit,
} from "@/lib/admin/http";
import {
  deleteArmadaFromSupabase,
  deleteKontrakFromSupabase,
  deleteSewaFromSupabase,
  getStorageMode,
  loadServerRentalData,
  persistArmadaBatchToSupabase,
  persistArmadaToSupabase,
  persistInvoiceSettingsToSupabase,
  persistKontrakToSupabase,
  persistSewaToSupabase,
  StorageConflictError,
  verifyActiveSession,
  writeAdminAuditLog,
} from "@/lib/admin/storage";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const MAX_ADMIN_BODY_BYTES = 262_144; // 256 KB

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function requireAuth(request: NextRequest) {
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyActiveSession(token);
}

export async function GET(request: NextRequest) {
  const session = await requireAuth(request);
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
  if (!verifySameOriginRequest(request.headers)) {
    return NextResponse.json(
      { ok: false, error: "Permintaan ditolak (origin tidak valid)." },
      { status: 403, headers: NO_CACHE_HEADERS }
    );
  }

  if (!isJsonContentType(request.headers)) {
    return NextResponse.json(
      { ok: false, error: "Content-Type harus application/json." },
      { status: 415, headers: NO_CACHE_HEADERS }
    );
  }

  const session = await requireAuth(request);
  if (!session) {
    return NextResponse.json(
      { ok: false, error: "Akses ditolak. Silakan masuk terlebih dahulu." },
      { status: 401, headers: NO_CACHE_HEADERS }
    );
  }

  const parsedBody = await readJsonBodyWithLimit(request, MAX_ADMIN_BODY_BYTES);
  if (!parsedBody.ok) {
    return NextResponse.json(
      { ok: false, error: parsedBody.error },
      { status: parsedBody.status, headers: NO_CACHE_HEADERS }
    );
  }

  const body = parsedBody.data;
  const action = typeof body.action === "string" ? body.action : "";
  const ipHash = getClientIpHash(request);

  const mode = getStorageMode();
  if (mode !== "supabase") {
    return NextResponse.json(
      {
        ok: false,
        storageMode: "local",
        error: "Layanan penyimpanan cloud belum terhubung.",
      },
      { status: 503, headers: NO_CACHE_HEADERS }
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
      if (!isPlainRecord(body.input)) {
        return NextResponse.json(
          { ok: false, error: "Data mobil tidak valid." },
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }
      const rawInput = body.input as unknown as ArmadaInput;
      const requestedId =
        typeof rawInput.id === "string" ? rawInput.id.trim() : "";
      const isUpdate = Boolean(requestedId);
      if (isUpdate && !current.armada.some((a) => a.id === requestedId)) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Data mobil sudah berubah atau dihapus dari perangkat lain. Data akan dimuat ulang.",
          },
          { status: 409, headers: NO_CACHE_HEADERS }
        );
      }
      const sanitizedInput: ArmadaInput = {
        ...rawInput,
        id: isUpdate ? requestedId : undefined,
      };
      const res = saveArmada(current, sanitizedInput);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error, field: res.field },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      await persistArmadaToSupabase(res.data.item, isUpdate);
      revalidatePath("/");
      revalidatePath("/armada");
      revalidatePath("/kontak");
      await writeAdminAuditLog({
        actor: session.sub,
        action: isUpdate ? "armada.update" : "armada.create",
        entityType: "vehicle",
        entityId: res.data.item.id,
        ipHash,
      });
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
      if (updated) await persistArmadaToSupabase(updated, true);
      revalidatePath("/");
      revalidatePath("/armada");
      revalidatePath("/kontak");
      await writeAdminAuditLog({
        actor: session.sub,
        action: "armada.toggle_kondisi",
        entityType: "vehicle",
        entityId: armadaId,
        ipHash,
        details: { kondisi },
      });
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
      revalidatePath("/");
      revalidatePath("/armada");
      revalidatePath("/kontak");
      await writeAdminAuditLog({
        actor: session.sub,
        action: "armada.delete",
        entityType: "vehicle",
        entityId: armadaId,
        ipHash,
      });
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
      revalidatePath("/");
      revalidatePath("/armada");
      revalidatePath("/kontak");
      await writeAdminAuditLog({
        actor: session.sub,
        action: "armada.import_catalog",
        entityType: "vehicle",
        ipHash,
        details: { addedCount: result.addedCount },
      });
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
      if (!isPlainRecord(body.input)) {
        return NextResponse.json(
          { ok: false, error: "Data sewa tidak valid." },
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }
      const rawInput = body.input as unknown as SewaInput;
      const requestedId =
        typeof rawInput.id === "string" ? rawInput.id.trim() : "";
      const isUpdate = Boolean(requestedId);
      if (isUpdate && !current.sewa.some((s) => s.id === requestedId)) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Catatan sewa sudah berubah atau dihapus dari perangkat lain. Data akan dimuat ulang.",
          },
          { status: 409, headers: NO_CACHE_HEADERS }
        );
      }
      const sanitizedInput: SewaInput = {
        ...rawInput,
        id: isUpdate ? requestedId : undefined,
      };
      const res = saveSewa(current, sanitizedInput);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error, field: res.field },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      await persistSewaToSupabase(res.data.item, isUpdate);
      await writeAdminAuditLog({
        actor: session.sub,
        action: isUpdate ? "sewa.update" : "sewa.create",
        entityType: "rental",
        entityId: res.data.item.id,
        ipHash,
      });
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
      if (updated) await persistSewaToSupabase(updated, true);
      await writeAdminAuditLog({
        actor: session.sub,
        action: "sewa.update_status",
        entityType: "rental",
        entityId: sewaId,
        ipHash,
        details: { status },
      });
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "record-payment") {
      const sewaId = typeof body.sewaId === "string" ? body.sewaId : "";
      if (
        typeof body.jumlahBayar !== "number" ||
        !Number.isFinite(body.jumlahBayar)
      ) {
        return NextResponse.json(
          { ok: false, error: "Nominal pembayaran tidak valid." },
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }
      const res = recordSewaPayment(current, sewaId, body.jumlahBayar);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      const updated = res.data.sewa.find((s) => s.id === sewaId);
      if (updated) await persistSewaToSupabase(updated, true);
      await writeAdminAuditLog({
        actor: session.sub,
        action: "sewa.record_payment",
        entityType: "rental",
        entityId: sewaId,
        ipHash,
        details: { jumlahBayar: body.jumlahBayar },
      });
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
      await writeAdminAuditLog({
        actor: session.sub,
        action: "sewa.delete",
        entityType: "rental",
        entityId: sewaId,
        ipHash,
      });
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "save-kontrak") {
      if (!isPlainRecord(body.input)) {
        return NextResponse.json(
          { ok: false, error: "Data kontrak tidak valid." },
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }
      const rawInput = body.input as unknown as KontrakInput;
      const requestedId =
        typeof rawInput.id === "string" ? rawInput.id.trim() : "";
      const isUpdate = Boolean(requestedId);
      if (isUpdate && !current.kontrak.some((k) => k.id === requestedId)) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Catatan kontrak sudah berubah atau dihapus dari perangkat lain. Data akan dimuat ulang.",
          },
          { status: 409, headers: NO_CACHE_HEADERS }
        );
      }
      const sanitizedInput: KontrakInput = {
        ...rawInput,
        id: isUpdate ? requestedId : undefined,
      };
      const res = saveKontrak(current, sanitizedInput);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error, field: res.field },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      await persistKontrakToSupabase(res.data.item, isUpdate);
      await writeAdminAuditLog({
        actor: session.sub,
        action: isUpdate ? "kontrak.update" : "kontrak.create",
        entityType: "contract",
        entityId: res.data.item.id,
        ipHash,
      });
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
      if (updated) await persistKontrakToSupabase(updated, true);
      await writeAdminAuditLog({
        actor: session.sub,
        action: "kontrak.update_status",
        entityType: "contract",
        entityId: kontrakId,
        ipHash,
        details: { status },
      });
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "record-kontrak-payment") {
      const kontrakId =
        typeof body.kontrakId === "string" ? body.kontrakId : "";
      if (
        typeof body.jumlahBayar !== "number" ||
        !Number.isFinite(body.jumlahBayar)
      ) {
        return NextResponse.json(
          { ok: false, error: "Nominal pembayaran kontrak tidak valid." },
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }
      const res = recordKontrakPayment(current, kontrakId, body.jumlahBayar);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      const updated = res.data.kontrak.find((k) => k.id === kontrakId);
      if (updated) await persistKontrakToSupabase(updated, true);
      await writeAdminAuditLog({
        actor: session.sub,
        action: "kontrak.record_payment",
        entityType: "contract",
        entityId: kontrakId,
        ipHash,
        details: { jumlahBayar: body.jumlahBayar },
      });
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
      await writeAdminAuditLog({
        actor: session.sub,
        action: "kontrak.delete",
        entityType: "contract",
        entityId: kontrakId,
        ipHash,
      });
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    if (action === "save-invoice-settings") {
      if (!isPlainRecord(body.input)) {
        return NextResponse.json(
          { ok: false, error: "Data pengaturan invoice tidak valid." },
          { status: 400, headers: NO_CACHE_HEADERS }
        );
      }
      const input = body.input as unknown as InvoiceSettingsInput;
      const res = saveInvoiceSettings(current, input);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: res.error, field: res.field },
          { status: 422, headers: NO_CACHE_HEADERS }
        );
      }
      await persistInvoiceSettingsToSupabase(res.data.settings);
      await writeAdminAuditLog({
        actor: session.sub,
        action: "settings.save_invoice",
        entityType: "invoice_settings",
        entityId: "default",
        ipHash,
      });
      return NextResponse.json(
        { ok: true, storageMode: "supabase", data: res.data.data },
        { status: 200, headers: NO_CACHE_HEADERS }
      );
    }

    return NextResponse.json(
      { ok: false, error: "Aksi tidak dikenali." },
      { status: 400, headers: NO_CACHE_HEADERS }
    );
  } catch (err) {
    if (err instanceof StorageConflictError) {
      return NextResponse.json(
        { ok: false, storageMode: "supabase", error: err.message },
        { status: 409, headers: NO_CACHE_HEADERS }
      );
    }
    console.error("[api/admin] mutation error:", err);
    return NextResponse.json(
      {
        ok: false,
        storageMode: "supabase",
        error: "Terjadi kesalahan saat menyimpan ke database. Silakan coba lagi.",
      },
      { status: 500, headers: NO_CACHE_HEADERS }
    );
  }
}
