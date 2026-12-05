// docs/CENSUS.md (what the census check is and its score), as plain text. Built at build time.
import { loadCensusDoc } from "@/lib/ui/data";

export function GET(): Response {
  const doc = loadCensusDoc();
  if (doc === null) return new Response("Not published yet.", { status: 404 });
  return new Response(doc, { headers: { "content-type": "text/markdown; charset=utf-8" } });
}
