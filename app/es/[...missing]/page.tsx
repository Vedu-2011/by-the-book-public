// Unknown addresses under /es: the Spanish "Page not found" (app/es/not-found.tsx), status 404.
import { notFound } from "next/navigation";
import { setLang } from "@/lib/ui/i18n";

export default function MissingSpanish(): never {
  setLang("es");
  notFound();
}
