// What the engine called on every passage it read, per live law (scripts/calls.ts). Built at build time.
import { loadRawLiveFile } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json(loadRawLiveFile("calls"));
}
