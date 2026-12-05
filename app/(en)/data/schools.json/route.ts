// The school list the site uses (from the state's public school file). Built at build time.
import { loadSchools } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json(loadSchools());
}
