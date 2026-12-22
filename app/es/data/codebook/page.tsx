// /es/data/codebook: the English page, rendered in Spanish (column text stays English, marked lang="en").
import Page, { generateMetadata as englishMetadata } from "@/app/(en)/data/codebook/page";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishCodebookPage() {
  setLang("es");
  return <Page />;
}
