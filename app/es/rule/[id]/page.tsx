// /es/rule/<id>: the English rule page, rendered in Spanish.
import Page, { generateMetadata as englishMetadata, generateStaticParams } from "@/app/(en)/rule/[id]/page";
import { setLang } from "@/lib/ui/i18n";

// Allowed to block (Next 16 "instant" config): a page not built ahead of time waits for its params and data, then
// sends the whole page or a 404, as before. Without this, hosts that prerender it on first visit (Netlify) gave 500 (job 101).
export const instant = false;

// Same params as the English route; Next types each route's props by its path, hence the one cast.
const asEnglish = (props: PageProps<"/es/rule/[id]">) => props as unknown as PageProps<"/rule/[id]">;

export { generateStaticParams };

export function generateMetadata(props: PageProps<"/es/rule/[id]">) {
  setLang("es");
  return englishMetadata(asEnglish(props));
}

export default function SpanishRulePage(props: PageProps<"/es/rule/[id]">) {
  setLang("es");
  return <Page {...asEnglish(props)} />;
}
