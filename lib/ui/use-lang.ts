"use client";
// The page's language for client components, read from the URL ("/es/..." = Spanish). Works in server rendering too,
// so the first HTML and the browser agree.
import { usePathname } from "next/navigation";
import { langOfPath, translator, type Translator } from "@/lib/ui/i18n";

export function useT(): Translator {
  return translator(langOfPath(usePathname() ?? "/"));
}
