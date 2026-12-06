import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Operia | Inventario",
  description: "Consultá y registrá los lotes de tu empresa.",
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-GT">
      <head><link rel="stylesheet" href="/brand/operia.css" /></head>
      <body className="operia-ui">{children}</body>
    </html>
  );
}
