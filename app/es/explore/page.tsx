// /es/explore: the English page, rendered in Spanish.
import Page, { generateMetadata as englishMetadata } from "@/app/(en)/explore/page";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishExplorePage() {
  setLang("es");
  return <Page />;
}
