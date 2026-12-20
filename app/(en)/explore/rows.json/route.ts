// The full rows behind /explore (quote, link, dates), built at build time. The page fetches this only when someone
// presses "Download these rows", then writes the CSV from the rows they filtered.
import { exploreCsv, loadExplore } from "@/lib/ui/explore";

export function GET(): Response {
  const data = loadExplore();
  const csv = exploreCsv(data);
  return Response.json({
    columns: csv.columns,
    rows: data.rows.map((r, i) => ({ id: r.id, cells: csv.cells[i] })),
  });
}
