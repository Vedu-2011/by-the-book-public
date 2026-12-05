import NotFound, { generateMetadata as englishMetadata } from "@/app/(en)/not-found";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishNotFound() {
  setLang("es");
  return <NotFound />;
}
