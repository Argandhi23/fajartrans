import type { Metadata } from "next";
import { cookies } from "next/headers";
import {
  ADMIN_SESSION_COOKIE,
  getAuthConfigStatus,
  isStrictProductionEnv,
} from "@/lib/admin/auth";
import {
  getStorageMode,
  loadServerRentalData,
  verifyActiveSession,
} from "@/lib/admin/storage";
import AdminLoginForm from "@/components/admin/AdminLoginForm";
import AdminPortalClient from "@/components/admin/AdminPortalClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Operasional",
  description:
    "Panel internal pengelolaan armada, sewa, kontrak, dan invoice resmi Fajar Trans Madiun.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function AdminPage() {
  const configStatus = getAuthConfigStatus();
  const storageReady =
    getStorageMode() === "supabase" || !isStrictProductionEnv();

  if (!configStatus.ready || !storageReady) {
    return (
      <AdminLoginForm
        configError={
          !configStatus.ready
            ? configStatus.reason
            : "Layanan penyimpanan belum siap. Silakan hubungi pengelola sistem."
        }
      />
    );
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const session = await verifyActiveSession(token);

  if (!session) {
    return <AdminLoginForm />;
  }

  const initial = await loadServerRentalData();

  return (
    <AdminPortalClient
      user={{
        username: session.sub,
        name: session.name,
        role: session.role,
      }}
      storageMode={initial.storageMode}
      initialServerData={initial.data}
      initialServerError={initial.error}
    />
  );
}
