// /es/mn/school/<id>: the English Minnesota school page, rendered in Spanish.
import Page, {
  generateMetadata as englishMetadata,
  generateStaticParams as englishParams,
} from "@/app/(en)/mn/school/[id]/page";
import { setLang } from "@/lib/ui/i18n";

// Same params as the English route; Next types each route's props by its path, hence the one cast.
const asEnglish = (props: PageProps<"/es/mn/school/[id]">) => props as unknown as PageProps<"/mn/school/[id]">;

const SPANISH_PRERENDER = 40;

export function generateStaticParams() {
  return englishParams().slice(0, SPANISH_PRERENDER);
}

export function generateMetadata(props: PageProps<"/es/mn/school/[id]">) {
  setLang("es");
  return englishMetadata(asEnglish(props));
}

export default function SpanishMinnesotaSchoolPage(props: PageProps<"/es/mn/school/[id]">) {
  setLang("es");
  return <Page {...asEnglish(props)} />;
}
