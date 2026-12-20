// /es/research: the English page, rendered in Spanish.
import Page, { generateMetadata as englishMetadata } from "@/app/(en)/research/page";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishResearchPage() {
  setLang("es");
  return <Page />;
}
