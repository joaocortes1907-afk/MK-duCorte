import type { Metadata, Viewport } from "next";
import { Outfit, Plus_Jakarta_Sans } from "next/font/google";
import { LiquidChrome } from "@/components/public/LiquidChrome";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const outfit = Outfit({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MK duCorte — Barbearia em Palmas/TO",
  description:
    "Agende seu horário online na Barbearia MK duCorte em Palmas/TO. Corte, barba, sobrancelha, luzes, nevou e pigmentação.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MK duCorte",
  },
  icons: {
    icon: "/logo-mk.jpg",
    apple: "/logo-mk.jpg",
  },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`dark ${plusJakarta.variable} ${outfit.variable}`}>
      <body className="min-h-screen bg-black text-zinc-100 antialiased selection:bg-[#f2b632]/30 selection:text-white">
        <LiquidChrome />
        {children}
      </body>
    </html>
  );
}
