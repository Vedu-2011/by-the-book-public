// /es/il: the English Illinois page, rendered in Spanish.
import Page, { generateMetadata as englishMetadata } from "@/app/(en)/il/page";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishIllinoisPage() {
  setLang("es");
  return <Page />;
}
