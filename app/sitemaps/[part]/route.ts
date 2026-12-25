// /sitemaps/1.xml, /sitemaps/2.xml, …: the public pages, at most 45,000 in each (lib/ui/sitemap.ts).
import { publicPaths, sitemapPartXml, sitemapParts, XML_HEADERS } from "@/lib/ui/sitemap";

export function generateStaticParams() {
  return sitemapParts(publicPaths()).map((_, i) => ({ part: `${i + 1}.xml` }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ part: string }> }): Promise<Response> {
  const number = /^([1-9]\d{0,3})\.xml$/.exec((await params).part)?.[1];
  const paths = number ? sitemapParts(publicPaths())[Number(number) - 1] : undefined;
  if (!paths) return new Response("Not found", { status: 404 });
  return new Response(sitemapPartXml(paths), { headers: XML_HEADERS });
}
