import type { Metadata, Viewport } from "next";
import { SiteShell, shellMetadata } from "@/components/site-shell";
import "../globals.css";

// Root layout for the English pages. Spanish pages under /es have their own root layout (app/es/layout.tsx) so
// <html lang> is right in the very first HTML.
export const metadata: Metadata = shellMetadata("en");

export const viewport: Viewport = { themeColor: "#1c2836" };

export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  return <SiteShell lang="en">{children}</SiteShell>;
}
