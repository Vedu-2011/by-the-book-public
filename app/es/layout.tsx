import type { Metadata, Viewport } from "next";
import { SiteShell, shellMetadata } from "@/components/site-shell";
import "../globals.css";

// Root layout for the Spanish pages (every page under /es). Same frame as English, <html lang="es">.
export const metadata: Metadata = shellMetadata("es");

export const viewport: Viewport = { themeColor: "#eef2f6" };

export default function SpanishLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell lang="es">{children}</SiteShell>;
}
