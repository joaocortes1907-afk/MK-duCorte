import type { Metadata, Viewport } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import { LiquidChrome } from "@/components/public/LiquidChrome";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-playfair",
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
    <html lang="pt-BR" className={`dark ${inter.variable} ${playfair.variable}`}>
      <body className="min-h-screen bg-black text-zinc-100 antialiased selection:bg-[#f2b632]/30 selection:text-white">
        <LiquidChrome />
        {children}
      </body>
    </html>
  );
}
