// Counts, data date, accuracy-test status and AI spend ("index": null for sample data). Built at build time.
import { dataSource, loadIndex } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json({ source: dataSource(), index: loadIndex() });
}
