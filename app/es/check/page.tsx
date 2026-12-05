// /es/check: the English page, rendered in Spanish.
import Page, { generateMetadata as englishMetadata } from "@/app/(en)/check/page";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishCheckPage() {
  setLang("es");
  return <Page />;
}
