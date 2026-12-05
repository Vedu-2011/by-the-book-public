// /es/map: the English page, rendered in Spanish.
import Page, { generateMetadata as englishMetadata } from "@/app/(en)/map/page";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishMapPage() {
  setLang("es");
  return <Page />;
}
