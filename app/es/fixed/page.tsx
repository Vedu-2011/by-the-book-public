// /es/fixed: the English page, rendered in Spanish.
import Page, { generateMetadata as englishMetadata } from "@/app/(en)/fixed/page";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishFixedPage() {
  setLang("es");
  return <Page />;
}
