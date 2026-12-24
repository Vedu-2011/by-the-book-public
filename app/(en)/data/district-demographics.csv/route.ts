// District size and locale per district (NCES), joined to our data. Built at build time from public-data/derived.
import { districtDemographicsCsv } from "@/lib/ui/district-demographics";

export function GET(): Response {
  return new Response(districtDemographicsCsv(), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="by-the-book-district-demographics.csv"',
    },
  });
}
