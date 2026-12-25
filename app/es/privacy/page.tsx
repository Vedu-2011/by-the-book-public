// /es/privacy: the English page, rendered in Spanish.
import Page, { generateMetadata as englishMetadata } from "@/app/(en)/privacy/page";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishPrivacyPage() {
  setLang("es");
  return <Page />;
}
