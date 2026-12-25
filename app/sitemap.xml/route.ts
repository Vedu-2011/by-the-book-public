// /sitemap.xml: the list of sitemap parts (lib/ui/sitemap.ts). No request data is read, so Next builds it once.
import { publicPaths, sitemapIndexXml, sitemapParts, XML_HEADERS } from "@/lib/ui/sitemap";

export function GET(): Response {
  return new Response(sitemapIndexXml(sitemapParts(publicPaths()).length), { headers: XML_HEADERS });
}
