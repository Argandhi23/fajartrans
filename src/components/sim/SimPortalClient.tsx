"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  createInitialDatabase,
  validateDatabaseIntegrity,
} from "@/lib/sim";
import type { SimDatabase } from "@/lib/sim";
import SimOverviewTab from "./SimOverviewTab";
import MasterDataTab from "./MasterDataTab";
import TransaksiFormTab from "./TransaksiFormTab";
import QueryAnalyticsTab from "./QueryAnalyticsTab";
import ReportsTab from "./ReportsTab";
import GisMapTab from "./GisMapTab";
import ErdAndTestingTab from "./ErdAndTestingTab";
import BackupExportTab from "./BackupExportTab";
import {
  CalendarCheck,
  Car,
  CheckCircle2,
  ExternalLink,
  FileText,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";

const STORAGE_KEY = "fajartrans-sim-db-v1";
const SERVER_SNAPSHOT: SimDatabase = createInitialDatabase();

let clientSnapshot: SimDatabase | null = null;
const storeListeners = new Set<() => void>();

function subscribeStore(listener: () => void) {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

function getClientSnapshot(): SimDatabase {
  if (clientSnapshot) return clientSnapshot;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SimDatabase;
      if (
        parsed &&
        Array.isArray(parsed.armada) &&
        Array.isArray(parsed.pelanggan) &&
        Array.isArray(parsed.layanan) &&
        Array.isArray(parsed.transaksi) &&
        Array.isArray(parsed.lokasi_gis) &&
        validateDatabaseIntegrity(parsed).length === 0
      ) {
        clientSnapshot = parsed;
        return clientSnapshot;
      }
    }
  } catch {
    // Abaikan kesalahan pembacaan localStorage
  }
  clientSnapshot = createInitialDatabase();
  return clientSnapshot;
}

function getServerSnapshot(): SimDatabase {
  return SERVER_SNAPSHOT;
}

function persistSimDatabase(next: SimDatabase) {
  clientSnapshot = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Abaikan jika penyimpanan lokal tidak tersedia
  }
  for (const listener of storeListeners) {
    listener();
  }
}

export type SectionId =
  | "overview"
  | "transaksi"
  | "master"
  | "query"
  | "laporan"
  | "gis"
  | "sistem";

type SystemSubTab = "backup" | "uji" | "skema";

interface AuthenticatedUser {
  username: string;
  name: string;
  role: string;
}

const NAV_ITEMS: Array<{
  id: SectionId;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "overview", label: "Ringkasan", icon: LayoutDashboard },
  { id: "transaksi", label: "Reservasi", icon: CalendarCheck },
  { id: "master", label: "Armada & Pelanggan", icon: Car },
  { id: "query", label: "Pencarian & Rekap", icon: Search },
  { id: "laporan", label: "Laporan", icon: FileText },
  { id: "gis", label: "Peta Lokasi", icon: MapPin },
  { id: "sistem", label: "Sistem & Data", icon: SlidersHorizontal },
];

export default function SimPortalClient({
  user,
}: {
  user: AuthenticatedUser;
}) {
  const router = useRouter();
  const db = useSyncExternalStore(
    subscribeStore,
    getClientSnapshot,
    getServerSnapshot
  );
  const [activeSection, setActiveSection] = useState<SectionId>("overview");
  const [systemTab, setSystemTab] = useState<SystemSubTab>("backup");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [toast, setToast] = useState<string>("");
  const [loggingOut, setLoggingOut] = useState(false);

  const handleUpdateDb = (next: SimDatabase, feedbackMessage: string) => {
    persistSimDatabase(next);
    setToast(feedbackMessage);
  };

  const handleNavigate = (target: string) => {
    const valid = NAV_ITEMS.some((item) => item.id === target);
    if (valid) {
      setActiveSection(target as SectionId);
      setMobileNavOpen(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/sim/auth", { method: "DELETE" });
    } finally {
      router.refresh();
    }
  };

  const activeNav = NAV_ITEMS.find((i) => i.id === activeSection) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-neutral-900 flex flex-col lg:flex-row print:block print:bg-white">
      {/* Mobile Header */}
      <header className="no-print lg:hidden sticky top-0 z-30 h-14 bg-white border-b border-neutral-200 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Buka menu navigasi"
            className="p-1.5 -ml-1.5 rounded-lg text-neutral-600 hover:bg-neutral-100 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="text-sm font-semibold text-neutral-900">
            {activeNav.label}
          </span>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="text-xs font-medium text-neutral-500 hover:text-neutral-900 flex items-center gap-1 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar
        </button>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileNavOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-neutral-900/30"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[80vw] bg-white h-full border-r border-neutral-200 flex flex-col">
            <div className="h-14 px-4 border-b border-neutral-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="relative w-7 h-7">
                  <Image
                    src="/logo.png"
                    alt="Fajar Trans"
                    fill
                    className="object-contain"
                  />
                </div>
                <span className="text-sm font-semibold text-neutral-900">
                  Fajar Trans
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Tutup menu"
                className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer ${
                      isActive
                        ? "bg-neutral-100 text-neutral-950 font-medium"
                        : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? "text-amber-600" : "text-neutral-400"
                      }`}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-neutral-200 space-y-2">
              <div className="px-3 py-1.5">
                <p className="text-xs font-medium text-neutral-900 truncate">
                  {user.name}
                </p>
                <p className="text-[11px] text-neutral-500 truncate">
                  {user.role}
                </p>
              </div>
              <Link
                href="/"
                className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
              >
                <ExternalLink className="w-3.5 h-3.5 text-neutral-400" />
                Lihat Website
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-red-600 hover:bg-red-50 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                {loggingOut ? "Keluar..." : "Keluar"}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col w-60 shrink-0 bg-white border-r border-neutral-200 sticky top-0 h-screen">
        <div className="h-16 px-5 border-b border-neutral-200 flex items-center gap-2.5">
          <div className="relative w-7 h-7 shrink-0">
            <Image
              src="/logo.png"
              alt="Fajar Trans"
              fill
              className="object-contain"
              priority
            />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-neutral-900 leading-tight truncate">
              Fajar Trans
            </p>
            <p className="text-[11px] text-neutral-500 truncate">
              Panel Operasional
            </p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                  isActive
                    ? "bg-neutral-100 text-neutral-950 font-medium"
                    : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "text-amber-600" : "text-neutral-400"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-neutral-200 space-y-1">
          <div className="px-3 py-1.5 mb-1">
            <p className="text-xs font-medium text-neutral-900 truncate">
              {user.name}
            </p>
            <p className="text-[11px] text-neutral-500 truncate">
              {user.role} &middot; @{user.username}
            </p>
          </div>
          <Link
            href="/"
            className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5 text-neutral-400" />
            Lihat Website
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs text-neutral-600 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            {loggingOut ? "Keluar..." : "Keluar"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 print:w-full">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 print:p-0 print:max-w-none">
          {toast && (
            <div className="no-print mb-5 rounded-lg bg-white border border-neutral-200 px-4 py-2.5 flex items-center justify-between gap-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <div className="flex items-center gap-2 text-xs text-neutral-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{toast}</span>
              </div>
              <button
                type="button"
                onClick={() => setToast("")}
                className="text-xs font-medium text-neutral-400 hover:text-neutral-800 cursor-pointer shrink-0"
              >
                Tutup
              </button>
            </div>
          )}

          {activeSection === "overview" && (
            <SimOverviewTab db={db} onNavigateTab={handleNavigate} />
          )}
          {activeSection === "transaksi" && (
            <TransaksiFormTab db={db} onUpdateDb={handleUpdateDb} />
          )}
          {activeSection === "master" && (
            <MasterDataTab db={db} onUpdateDb={handleUpdateDb} />
          )}
          {activeSection === "query" && <QueryAnalyticsTab db={db} />}
          {activeSection === "laporan" && <ReportsTab db={db} />}
          {activeSection === "gis" && <GisMapTab db={db} />}
          {activeSection === "sistem" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-semibold text-neutral-900 tracking-tight">
                    Sistem &amp; Data
                  </h1>
                  <p className="text-sm text-neutral-500 mt-0.5">
                    Cadangan data, ekspor spreadsheet, pemeriksaan integritas,
                    dan struktur tabel.
                  </p>
                </div>
                <div className="inline-flex rounded-lg bg-neutral-100 p-1 self-start">
                  {[
                    { id: "backup" as const, label: "Cadangan & Ekspor" },
                    { id: "uji" as const, label: "Cek Integritas" },
                    { id: "skema" as const, label: "Struktur Tabel" },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSystemTab(tab.id)}
                      className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        systemTab === tab.id
                          ? "bg-white text-neutral-900 shadow-xs"
                          : "text-neutral-600 hover:text-neutral-900"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {systemTab === "backup" && (
                <BackupExportTab db={db} onRestoreDb={handleUpdateDb} />
              )}
              {systemTab === "uji" && (
                <ErdAndTestingTab db={db} mode="testing" />
              )}
              {systemTab === "skema" && (
                <ErdAndTestingTab db={db} mode="schema" />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
