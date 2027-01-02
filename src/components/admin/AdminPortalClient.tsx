"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { carList } from "@/lib/data";
import {
  createEmptyRentalData,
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
  validateRentalData,
} from "@/lib/admin";
import type {
  ArmadaInput,
  ArmadaKondisi,
  InvoiceSettingsInput,
  KontrakInput,
  KontrakStatus,
  RentalData,
  SewaInput,
  SewaItem,
  SewaStatus,
  StorageMode,
} from "@/lib/admin";
import BerandaSection from "./BerandaSection";
import SewaSection from "./SewaSection";
import KontrakSection from "./KontrakSection";
import ArmadaSection from "./ArmadaSection";
import RekapSection from "./RekapSection";
import PengaturanSection from "./PengaturanSection";
import {
  AlertCircle,
  BarChart3,
  CalendarDays,
  Car,
  CheckCircle2,
  ExternalLink,
  FileText,
  Home,
  LogOut,
  Settings2,
} from "lucide-react";

const AUTO_SYNC_INTERVAL_MS = 30_000;
const AUTO_SYNC_MIN_GAP_MS = 8_000;

const LOCAL_STORAGE_KEY = "fajartrans-ops-v3";
const LEGACY_LOCAL_STORAGE_KEY = "fajartrans-ops-v2";
const SEEDED_SERVER_SNAPSHOT: RentalData = importCatalogArmada(
  createEmptyRentalData("1970-01-01T00:00:00.000Z"),
  carList,
  "1970-01-01T00:00:00.000Z"
).data;

let localCache: RentalData | null = null;
const localListeners = new Set<() => void>();

function subscribeLocalStore(listener: () => void) {
  localListeners.add(listener);
  return () => {
    localListeners.delete(listener);
  };
}

function readLocalStore(): RentalData {
  if (localCache) return localCache;
  try {
    const raw =
      window.localStorage.getItem(LOCAL_STORAGE_KEY) ||
      window.localStorage.getItem(LEGACY_LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      const valid = validateRentalData(parsed);
      if (valid.ok) {
        if (
          valid.data.armada.length === 0 &&
          valid.data.sewa.length === 0 &&
          valid.data.kontrak.length === 0
        ) {
          const synced = importCatalogArmada(valid.data, carList).data;
          localCache = synced;
          try {
            window.localStorage.setItem(
              LOCAL_STORAGE_KEY,
              JSON.stringify(synced)
            );
          } catch {
            // Abaikan error penyimpanan lokal
          }
          return localCache;
        }
        localCache = valid.data;
        return localCache;
      }
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia atau rusak
  }
  localCache = importCatalogArmada(createEmptyRentalData(), carList).data;
  return localCache;
}

function getServerFallback(): RentalData {
  return SEEDED_SERVER_SNAPSHOT;
}

function writeLocalStore(next: RentalData) {
  localCache = next;
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Abaikan jika kuota penyimpanan penuh
  }
  for (const listener of localListeners) {
    listener();
  }
}

type TabId = "beranda" | "sewa" | "kontrak" | "armada" | "rekap" | "pengaturan";

interface AuthenticatedUser {
  username: string;
  name: string;
  role: string;
}

const DESKTOP_NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  icon: typeof Home;
}> = [
  { id: "beranda", label: "Beranda", icon: Home },
  { id: "sewa", label: "Sewa", icon: CalendarDays },
  { id: "kontrak", label: "Kontrak", icon: FileText },
  { id: "armada", label: "Armada", icon: Car },
  { id: "rekap", label: "Rekap", icon: BarChart3 },
  { id: "pengaturan", label: "Pengaturan Invoice", icon: Settings2 },
];

const MOBILE_NAV_ITEMS = DESKTOP_NAV_ITEMS.slice(0, 5);

export default function AdminPortalClient({
  user,
  storageMode,
  initialServerData,
  initialServerError,
}: {
  user: AuthenticatedUser;
  storageMode: StorageMode;
  initialServerData: RentalData;
  initialServerError?: string;
}) {
  const router = useRouter();
  const localData = useSyncExternalStore(
    subscribeLocalStore,
    readLocalStore,
    getServerFallback
  );
  const [cloudData, setCloudData] = useState<RentalData>(initialServerData);
  const [activeTab, setActiveTab] = useState<TabId>("beranda");
  const [openCreateOnMount, setOpenCreateOnMount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(
    initialServerError ? { type: "error", text: initialServerError } : null
  );
  const [loggingOut, setLoggingOut] = useState(false);

  const busyRef = useRef(false);
  const syncInFlightRef = useRef(false);
  const mutationSeqRef = useRef(0);
  const lastSyncAtRef = useRef(0);

  const data = storageMode === "supabase" ? cloudData : localData;

  const showOk = (text: string) => setToast({ type: "ok", text });
  const showErr = (text: string) => setToast({ type: "error", text });

  const syncCloudSilently = useCallback(
    async (force: boolean = false) => {
      if (storageMode !== "supabase") return;
      if (busyRef.current || syncInFlightRef.current) return;
      const now = Date.now();
      if (!force && now - lastSyncAtRef.current < AUTO_SYNC_MIN_GAP_MS) return;

      syncInFlightRef.current = true;
      lastSyncAtRef.current = now;
      const seqAtStart = mutationSeqRef.current;

      try {
        const res = await fetch("/api/admin", { cache: "no-store" });
        if (res.status === 401) {
          router.refresh();
          return;
        }
        if (!res.ok) return;
        const json = (await res.json()) as {
          ok?: boolean;
          data?: RentalData;
        };
        if (
          json.ok &&
          json.data &&
          seqAtStart === mutationSeqRef.current &&
          !busyRef.current
        ) {
          setCloudData(json.data);
        }
      } catch {
        // Sinkronisasi latar belakang hening — coba lagi pada siklus berikutnya
      } finally {
        syncInFlightRef.current = false;
      }
    },
    [storageMode, router]
  );

  useEffect(() => {
    if (storageMode !== "supabase") return;

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncCloudSilently(false);
      }
    };
    const handleFocus = () => {
      void syncCloudSilently(false);
    };
    const handleOnline = () => {
      void syncCloudSilently(true);
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void syncCloudSilently(false);
      }
    }, AUTO_SYNC_INTERVAL_MS);

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("online", handleOnline);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("online", handleOnline);
    };
  }, [storageMode, syncCloudSilently]);

  const callCloudApi = async (
    payload: Record<string, unknown>
  ): Promise<{
    ok: boolean;
    data?: RentalData;
    addedCount?: number;
    error?: string;
  }> => {
    mutationSeqRef.current += 1;
    busyRef.current = true;
    setBusy(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        data?: RentalData;
        addedCount?: number;
        error?: string;
      };
      if (res.status === 401) {
        router.refresh();
        return { ok: false, error: "Sesi berakhir. Silakan masuk ulang." };
      }
      if (res.status === 409) {
        busyRef.current = false;
        void syncCloudSilently(true);
        return {
          ok: false,
          error:
            json.error ??
            "Data berubah dari perangkat lain. Data terbaru telah dimuat ulang.",
        };
      }
      if (!res.ok || !json.ok || !json.data) {
        return {
          ok: false,
          error: json.error ?? "Gagal menyimpan perubahan ke database.",
        };
      }
      lastSyncAtRef.current = Date.now();
      setCloudData(json.data);
      return { ok: true, data: json.data, addedCount: json.addedCount };
    } catch {
      return { ok: false, error: "Tidak dapat terhubung ke server." };
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleSaveArmada = async (
    input: ArmadaInput
  ): Promise<{ ok: boolean; error?: string }> => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({ action: "save-armada", input });
      if (res.ok) showOk(`${input.nama} tersimpan.`);
      return { ok: res.ok, error: res.error };
    }
    const res = saveArmada(data, input);
    if (!res.ok) return { ok: false, error: res.error };
    writeLocalStore(res.data.data);
    showOk(`${res.data.item.nama} tersimpan.`);
    return { ok: true };
  };

  const handleToggleArmadaKondisi = async (
    armadaId: string,
    kondisi: ArmadaKondisi
  ) => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({
        action: "toggle-armada",
        armadaId,
        kondisi,
      });
      if (res.ok) showOk(`Status mobil diubah ke ${kondisi}.`);
      else if (res.error) showErr(res.error);
      return;
    }
    const res = toggleArmadaKondisi(data, armadaId, kondisi);
    if (!res.ok) {
      showErr(res.error);
      return;
    }
    writeLocalStore(res.data);
    showOk(`Status mobil diubah ke ${kondisi}.`);
  };

  const handleDeleteArmada = async (armadaId: string) => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({ action: "delete-armada", armadaId });
      if (res.ok) showOk("Mobil dihapus.");
      else if (res.error) showErr(res.error);
      return;
    }
    const res = deleteArmada(data, armadaId);
    if (!res.ok) {
      showErr(res.error);
      return;
    }
    writeLocalStore(res.data);
    showOk("Mobil dihapus.");
  };

  const handleImportCatalog = async () => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({ action: "import-catalog" });
      if (res.ok) {
        showOk(
          res.addedCount
            ? `${res.addedCount} mobil dari katalog website ditambahkan.`
            : "Seluruh mobil katalog sudah ada di daftar."
        );
      } else if (res.error) {
        showErr(res.error);
      }
      return;
    }
    const result = importCatalogArmada(data, carList);
    writeLocalStore(result.data);
    showOk(
      result.addedCount > 0
        ? `${result.addedCount} mobil dari katalog website ditambahkan.`
        : "Seluruh mobil katalog sudah ada di daftar."
    );
  };

  const handleSaveSewa = async (
    input: SewaInput
  ): Promise<{ ok: boolean; error?: string }> => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({ action: "save-sewa", input });
      if (res.ok) showOk(`Sewa atas nama ${input.namaPenyewa} tersimpan.`);
      return { ok: res.ok, error: res.error };
    }
    const res = saveSewa(data, input);
    if (!res.ok) return { ok: false, error: res.error };
    writeLocalStore(res.data.data);
    showOk(`Sewa atas nama ${res.data.item.namaPenyewa} tersimpan.`);
    return { ok: true };
  };

  const handleUpdateSewaStatus = async (sewaId: string, status: SewaStatus) => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({
        action: "update-sewa-status",
        sewaId,
        status,
      });
      if (res.ok) showOk(`Status sewa diperbarui ke ${status}.`);
      else if (res.error) showErr(res.error);
      return;
    }
    const res = updateSewaStatus(data, sewaId, status);
    if (!res.ok) {
      showErr(res.error);
      return;
    }
    writeLocalStore(res.data);
    showOk(`Status sewa diperbarui ke ${status}.`);
  };

  const handleRecordPayment = async (
    sewaId: string,
    jumlahBayarBaru: number
  ): Promise<{ ok: boolean; error?: string }> => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({
        action: "record-payment",
        sewaId,
        jumlahBayar: jumlahBayarBaru,
      });
      if (res.ok) showOk("Pembayaran dicatat.");
      return { ok: res.ok, error: res.error };
    }
    const res = recordSewaPayment(data, sewaId, jumlahBayarBaru);
    if (!res.ok) return { ok: false, error: res.error };
    writeLocalStore(res.data);
    showOk("Pembayaran dicatat.");
    return { ok: true };
  };

  const handleQuickPayFull = async (sewa: SewaItem) => {
    const res = await handleRecordPayment(sewa.id, sewa.totalBiaya);
    if (!res.ok && res.error) showErr(res.error);
  };

  const handleDeleteSewa = async (sewaId: string) => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({ action: "delete-sewa", sewaId });
      if (res.ok) showOk("Catatan sewa dihapus.");
      else if (res.error) showErr(res.error);
      return;
    }
    const res = deleteSewa(data, sewaId);
    if (!res.ok) {
      showErr(res.error);
      return;
    }
    writeLocalStore(res.data);
    showOk("Catatan sewa dihapus.");
  };

  const handleSaveKontrak = async (
    input: KontrakInput
  ): Promise<{ ok: boolean; error?: string }> => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({ action: "save-kontrak", input });
      if (res.ok) showOk(`Kontrak ${input.namaPihak} tersimpan.`);
      return { ok: res.ok, error: res.error };
    }
    const res = saveKontrak(data, input);
    if (!res.ok) return { ok: false, error: res.error };
    writeLocalStore(res.data.data);
    showOk(`Kontrak ${res.data.item.namaPihak} tersimpan.`);
    return { ok: true };
  };

  const handleUpdateKontrakStatus = async (
    kontrakId: string,
    status: KontrakStatus
  ) => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({
        action: "update-kontrak-status",
        kontrakId,
        status,
      });
      if (res.ok) showOk(`Status kontrak diperbarui ke ${status}.`);
      else if (res.error) showErr(res.error);
      return;
    }
    const res = updateKontrakStatus(data, kontrakId, status);
    if (!res.ok) {
      showErr(res.error);
      return;
    }
    writeLocalStore(res.data);
    showOk(`Status kontrak diperbarui ke ${status}.`);
  };

  const handleRecordKontrakPayment = async (
    kontrakId: string,
    jumlahBayarBaru: number
  ): Promise<{ ok: boolean; error?: string }> => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({
        action: "record-kontrak-payment",
        kontrakId,
        jumlahBayar: jumlahBayarBaru,
      });
      if (res.ok) showOk("Pembayaran kontrak dicatat.");
      return { ok: res.ok, error: res.error };
    }
    const res = recordKontrakPayment(data, kontrakId, jumlahBayarBaru);
    if (!res.ok) return { ok: false, error: res.error };
    writeLocalStore(res.data);
    showOk("Pembayaran kontrak dicatat.");
    return { ok: true };
  };

  const handleDeleteKontrak = async (kontrakId: string) => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({ action: "delete-kontrak", kontrakId });
      if (res.ok) showOk("Catatan kontrak dihapus.");
      else if (res.error) showErr(res.error);
      return;
    }
    const res = deleteKontrak(data, kontrakId);
    if (!res.ok) {
      showErr(res.error);
      return;
    }
    writeLocalStore(res.data);
    showOk("Catatan kontrak dihapus.");
  };

  const handleSaveInvoiceSettings = async (
    input: InvoiceSettingsInput
  ): Promise<{ ok: boolean; error?: string }> => {
    if (storageMode === "supabase") {
      const res = await callCloudApi({
        action: "save-invoice-settings",
        input,
      });
      if (res.ok) showOk("Pengaturan invoice & rekening berhasil disimpan.");
      return { ok: res.ok, error: res.error };
    }
    const res = saveInvoiceSettings(data, input);
    if (!res.ok) return { ok: false, error: res.error };
    writeLocalStore(res.data.data);
    showOk("Pengaturan invoice & rekening berhasil disimpan.");
    return { ok: true };
  };

  const handleSelectTab = (tab: TabId) => {
    setOpenCreateOnMount(false);
    setActiveTab(tab);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/auth", { method: "DELETE" });
    } finally {
      router.refresh();
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-[#1A1916] flex flex-col md:flex-row print:min-h-0 print:block print:bg-white">
      {/* Header Mobile */}
      <header className="no-print md:hidden sticky top-0 z-30 h-14 bg-white border-b border-[#E6E3DC] px-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="relative w-8 h-8 shrink-0">
            <Image
              src="/logo.png"
              alt="Fajar Trans"
              fill
              sizes="32px"
              className="object-contain"
            />
          </div>
          <span className="text-sm font-semibold text-[#1A1916]">
            Admin Fajar Trans
          </span>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => handleSelectTab("pengaturan")}
            aria-label="Pengaturan Invoice"
            className={`p-1.5 rounded-lg cursor-pointer ${
              activeTab === "pengaturan"
                ? "bg-[#FEF8EC] text-[#C27200]"
                : "text-[#615F58] hover:text-[#1A1916]"
            }`}
          >
            <Settings2 className="w-4 h-4" />
          </button>
          <Link
            href="/"
            className="text-xs text-[#615F58] hover:text-[#1A1916]"
          >
            Web
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="text-xs font-medium text-[#615F58] hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>
      </header>

      {/* Sidebar Desktop */}
      <aside className="no-print hidden md:flex md:flex-col w-60 shrink-0 bg-white border-r border-[#E6E3DC] sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-[#EEECE6] flex items-center gap-3">
          <div className="relative w-9 h-9 shrink-0">
            <Image
              src="/logo.png"
              alt="Fajar Trans"
              fill
              sizes="36px"
              className="object-contain"
            />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[#1A1916] leading-tight truncate">
              Fajar Trans
            </p>
            <p className="text-[11px] text-[#7A786F] truncate">
              Admin Operasional
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {DESKTOP_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm transition-colors cursor-pointer ${
                  active
                    ? "bg-[#FEF8EC] text-[#1A1916] font-semibold"
                    : "text-[#615F58] hover:bg-[#FAF9F6] hover:text-[#1A1916]"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? "text-[#C27200]" : "text-[#8A8880]"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#EEECE6] space-y-1">
          <div className="px-3 py-1.5 mb-1">
            <p className="text-xs font-medium text-[#1A1916] truncate">
              {user.name}
            </p>
            <p className="text-[11px] text-[#7A786F] truncate">{user.role}</p>
          </div>
          <Link
            href="/"
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[#615F58] hover:bg-[#F7F6F2] hover:text-[#1A1916]"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#8A8880]" />
            Lihat Website
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[#615F58] hover:bg-red-50 hover:text-red-700 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {loggingOut ? "Keluar..." : "Keluar"}
          </button>
        </div>
      </aside>

      {/* Konten Utama */}
      <div className="flex-1 min-w-0 pb-20 md:pb-0 print:pb-0">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 print:p-0 print:max-w-none">
          {toast && (
            <div
              className={`no-print mb-5 rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs ${
                toast.type === "error"
                  ? "bg-red-50 border-red-200 text-red-800"
                  : "bg-white border-[#E6E3DC] text-[#1A1916]"
              }`}
            >
              <div className="flex items-center gap-2">
                {toast.type === "error" ? (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                )}
                <span>{toast.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-xs font-medium text-[#7A786F] hover:text-[#1A1916] cursor-pointer shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {activeTab === "beranda" && (
            <BerandaSection
              data={data}
              busy={busy}
              onOpenNewSewa={() => {
                setOpenCreateOnMount(true);
                setActiveTab("sewa");
              }}
              onGoToTab={handleSelectTab}
              onQuickStatus={handleUpdateSewaStatus}
              onQuickPayFull={handleQuickPayFull}
              onImportCatalog={handleImportCatalog}
            />
          )}

          {activeTab === "sewa" && (
            <SewaSection
              data={data}
              busy={busy}
              initialOpenCreate={openCreateOnMount}
              onGoToArmada={() => handleSelectTab("armada")}
              onGoToSettings={() => handleSelectTab("pengaturan")}
              onSaveSewa={handleSaveSewa}
              onUpdateStatus={handleUpdateSewaStatus}
              onRecordPayment={handleRecordPayment}
              onDeleteSewa={handleDeleteSewa}
            />
          )}

          {activeTab === "kontrak" && (
            <KontrakSection
              data={data}
              busy={busy}
              onGoToArmada={() => handleSelectTab("armada")}
              onGoToSettings={() => handleSelectTab("pengaturan")}
              onSaveKontrak={handleSaveKontrak}
              onUpdateStatus={handleUpdateKontrakStatus}
              onRecordPayment={handleRecordKontrakPayment}
              onDeleteKontrak={handleDeleteKontrak}
            />
          )}

          {activeTab === "armada" && (
            <ArmadaSection
              data={data}
              busy={busy}
              onSaveArmada={handleSaveArmada}
              onToggleKondisi={handleToggleArmadaKondisi}
              onDeleteArmada={handleDeleteArmada}
              onImportCatalog={handleImportCatalog}
            />
          )}

          {activeTab === "rekap" && <RekapSection data={data} />}

          {activeTab === "pengaturan" && (
            <PengaturanSection
              key={data.invoiceSettings.updatedAt}
              settings={data.invoiceSettings}
              busy={busy}
              onSaveSettings={handleSaveInvoiceSettings}
            />
          )}
        </div>
      </div>

      {/* Bottom Navigation Bar Mobile (5 menu utama) */}
      <nav
        aria-label="Navigasi utama"
        className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E6E3DC] grid grid-cols-5 h-16"
      >
        {MOBILE_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
                active ? "text-[#1A1916]" : "text-[#7A786F]"
              }`}
            >
              <Icon
                className={`w-5 h-5 ${
                  active ? "text-[#C27200]" : "text-[#8A8880]"
                }`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
