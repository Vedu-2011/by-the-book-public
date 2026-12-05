// Every Illinois school's results in one file, hidden findings taken out. Built at build time.
import { publicResults } from "@/lib/ui/csv";
import { loadIlResults } from "@/lib/ui/state-data";

export function GET(): Response {
  return Response.json(publicResults(loadIlResults()));
}
