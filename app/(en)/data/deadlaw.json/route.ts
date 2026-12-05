// Handbooks that still print a repealed rule, as published (scripts/deadlaw.ts). Built at build time.
import { loadRawLiveFile } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json(loadRawLiveFile("deadlaw"));
}
