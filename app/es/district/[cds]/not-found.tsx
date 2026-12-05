import NotFound, { generateMetadata as englishMetadata } from "@/app/(en)/district/[cds]/not-found";
import { setLang } from "@/lib/ui/i18n";

export function generateMetadata() {
  setLang("es");
  return englishMetadata();
}

export default function SpanishDistrictNotFound() {
  setLang("es");
  return <NotFound />;
}
