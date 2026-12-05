// The accuracy test score sheets, California's and Illinois's, as published. Built at build time.
import { loadRawLiveFile } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json({ california: loadRawLiveFile("ca-bench"), illinois: loadRawLiveFile("il-bench") });
}
