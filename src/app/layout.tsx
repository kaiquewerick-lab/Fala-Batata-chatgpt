import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Beatball Ultimate",
  description: "Futebol de discos competitivo: online, offline, clubes, ligas, loja de discos e efeitos de gol.",
  applicationName: "Beatball Ultimate",
  appleWebApp: { capable: true, title: "Beatball Ultimate", statusBarStyle: "black-translucent" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, userScalable: false, viewportFit: "cover", themeColor: "#070b1d" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
