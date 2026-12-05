// /es/how-we-check: the English page, rendered in Spanish.
import Page, { generateMetadata as englishMetadata } from "@/app/(en)/how-we-check/page";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishHowWeCheckPage() {
  setLang("es");
  return <Page />;
}
