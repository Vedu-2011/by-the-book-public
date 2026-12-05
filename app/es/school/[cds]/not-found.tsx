import NotFound, { generateMetadata as englishMetadata } from "@/app/(en)/school/[cds]/not-found";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishSchoolNotFound() {
  setLang("es");
  return <NotFound />;
}
