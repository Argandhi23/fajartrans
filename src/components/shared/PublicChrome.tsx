"use client";

import { usePathname } from "next/navigation";
import Navbar from "@/components/shared/Navbar";
import Footer from "@/components/shared/Footer";

export default function PublicChrome({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isInternalPanel = pathname === "/sim" || pathname.startsWith("/sim/");

  if (isInternalPanel) {
    return <main className="min-h-screen bg-[#FAFAFA]">{children}</main>;
  }

  return (
    <>
      <Navbar />
      <main className="grow bg-slate-50">{children}</main>
      <Footer />
    </>
  );
}
