import type { Metadata, Viewport } from "next";
import "./globals.css";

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
  themeColor: "#070708",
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
    <html lang="pt-BR" className="dark">
      <body className="min-h-screen bg-[#070708] text-zinc-100 antialiased selection:bg-white/20 selection:text-white">
        {children}
      </body>
    </html>
  );
}
