// Minnesota's counts and data date, as published (California's are in /data/index.json). Built at build time.
import { loadRawLiveFile } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json({ index: loadRawLiveFile("mn-index") });
}
