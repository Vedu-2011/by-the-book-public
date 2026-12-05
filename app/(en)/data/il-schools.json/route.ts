// Illinois's school list, as published (public-data/live/states/il/schools.json). Built at build time.
import { loadRawLiveFile } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json(loadRawLiveFile("il-schools"));
}
