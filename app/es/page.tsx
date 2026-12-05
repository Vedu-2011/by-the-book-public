// /es: the home page in Spanish.
import Page from "@/app/(en)/page";
import { setLang } from "@/lib/ui/i18n";

export default function SpanishHomePage() {
  setLang("es");
  return <Page />;
}
