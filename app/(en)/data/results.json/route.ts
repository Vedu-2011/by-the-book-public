// Every school's results in one file, hidden findings taken out. Built at build time.
import { publicResults } from "@/lib/ui/csv";
import { loadAllResults } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json(publicResults(loadAllResults()));
}
