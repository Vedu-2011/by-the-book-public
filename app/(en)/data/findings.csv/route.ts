// Built at build time from the published data.
import { findingsCsv } from "@/lib/ui/csv";
import { loadAllResults, loadSchools } from "@/lib/ui/data";

export function GET(): Response {
  return new Response(findingsCsv(loadAllResults(), loadSchools()), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="by-the-book-findings.csv"',
    },
  });
}
