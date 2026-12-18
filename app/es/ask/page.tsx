// /es/ask: the English "Ask a handbook" page, in Spanish.
import { generateMetadata as englishMetadata } from "@/app/(en)/ask/page";
import { AskPage } from "@/app/(en)/ask/ask-page";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishAskPage({ searchParams }: PageProps<"/es/ask">) {
  setLang("es");
  return <AskPage searchParams={searchParams} lang="es" />;
}
