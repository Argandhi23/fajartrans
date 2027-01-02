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
  const isInternalPanel =
    pathname === "/admin" || pathname.startsWith("/admin/");

  if (isInternalPanel) {
    return (
      <main className="min-h-screen bg-[#F7F6F2] print:min-h-0 print:bg-white">
        {children}
      </main>
    );
  }

  return (
    <>
      <Navbar />
      <main className="grow bg-white">{children}</main>
      <Footer />
    </>
  );
}
