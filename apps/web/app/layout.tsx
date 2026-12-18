import type { Metadata, Viewport } from "next";
import { marca } from "../lib/marca";
import "./globals.css";
import "./workspace.css";
import "./summary.css";
import "./skeleton.css";

const title = `${marca.nombre} | Gestión comercial`;
export const viewport: Viewport = { themeColor: marca.tema };
export const metadata: Metadata = {
  referrer: "no-referrer",
  title: { default: title, template: `%s | ${marca.nombre}` },
  description: marca.descripcion,
  openGraph: { title, siteName: marca.nombre, description: marca.descripcion, locale: "es_GT" },
  icons: { icon: { url: marca.favicon, type: "image/svg+xml" }, shortcut: marca.faviconICO, apple: marca.appleTouch },
};

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-GT">
      <head>
        <link rel="preload" href="/brand/cuadrevo/fonts/Poppins-Regular.ttf" as="font" type="font/ttf" crossOrigin="anonymous" />
        <link rel="stylesheet" href="/brand/cuadrevo/cuadrevo.css" />
      </head>
      <body className="cuadrevo-ui">{children}</body>
    </html>
  );
}
