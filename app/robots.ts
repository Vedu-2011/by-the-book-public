import type { MetadataRoute } from "next";
import { PRODUCTION_URL } from "@/lib/ui/site-url";

// /robots.txt: every page is public, so nothing is closed off and no path is named.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${PRODUCTION_URL}/sitemap.xml` };
}
