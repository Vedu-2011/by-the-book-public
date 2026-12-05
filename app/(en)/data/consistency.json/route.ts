// public-data/live/consistency.json as published, for the "How we check ourselves" card. Built at build time.
import { loadRawLiveFile } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json(loadRawLiveFile("consistency"));
}
