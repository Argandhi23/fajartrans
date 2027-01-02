import type { Metadata } from "next";
import { Bricolage_Grotesque, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import PublicChrome from "@/components/shared/PublicChrome";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-bricolage",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://fajartrans.vercel.app"),
  title: {
    default: "Fajar Trans Madiun | Rental Mobil, Paket Wisata & Jemput Bandara",
    template: "%s | Fajar Trans Madiun",
  },
  description:
    "Solusi transportasi terpercaya di Madiun. Melayani rental mobil lepas kunci & dengan supir, perjalanan dinas kantor, paket wisata, jemput bandara, hingga ziarah wali 24 jam.",
  keywords: [
    "Fajar Trans",
    "Fajar Trans Madiun",
    "Rental Mobil Madiun",
    "Sewa Mobil Madiun",
    "Paket Wisata Madiun",
    "Jemput Bandara Madiun",
    "Ziarah Wali Madiun",
    "Sewa Hiace Madiun",
    "Sewa Innova Reborn Madiun",
  ],
  authors: [{ name: "Fajar Trans Madiun" }],
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/logo.png", type: "image/png" },
    ],
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    title: "Fajar Trans Madiun | Rental Mobil & Transportasi Terpercaya",
    description:
      "Layanan rental mobil lepas kunci, supir profesional, dinas kantor, paket wisata, jemput bandara, hingga ziarah wali di Madiun.",
    siteName: "Fajar Trans Madiun",
    locale: "id_ID",
    type: "website",
    images: [
      {
        url: "/logo.png",
        width: 500,
        height: 500,
        alt: "Fajar Trans Madiun Logo",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${jakarta.variable} ${bricolage.variable}`}>
      <body className="font-sans antialiased bg-white text-[#141412] flex flex-col min-h-screen selection:bg-[#FEF5E4] selection:text-[#141412]">
        <PublicChrome>{children}</PublicChrome>
      </body>
    </html>
  );
}
