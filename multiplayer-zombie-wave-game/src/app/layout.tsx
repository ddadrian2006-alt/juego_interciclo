import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "ZOMBIE ARENA — Oleadas, Bosses y Récords",
  description: "Shooter 2D cooperativo de oleadas zombis. Multijugador local, munición ilimitada, 7 armas legendarias de bosses y ranking de récords.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;500;600;700;800;900&display=swap" rel="stylesheet" />
      </head>
      <body className="bg-[#070907] text-lime-50 antialiased">{children}</body>
    </html>
  );
}
