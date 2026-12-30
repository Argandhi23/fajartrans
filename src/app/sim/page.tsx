import type { Metadata } from "next";
import { cookies } from "next/headers";
import { SIM_SESSION_COOKIE, verifySessionToken } from "@/lib/sim/auth";
import { loadServerRentalData } from "@/lib/sim/storage";
import SimLoginForm from "@/components/sim/SimLoginForm";
import SimPortalClient from "@/components/sim/SimPortalClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Operasional Rental",
  description:
    "Panel internal pencatatan sewa dan armada Fajar Trans Madiun.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function SimPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SIM_SESSION_COOKIE)?.value;
  const session = verifySessionToken(token);

  if (!session) {
    return <SimLoginForm />;
  }

  const initial = await loadServerRentalData();

  return (
    <SimPortalClient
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
