// By the Book vs. plain AI on the same passages and handbooks (scripts/baseline.ts). Built at build time.
import { loadRawLiveFile } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json(loadRawLiveFile("baseline"));
}
