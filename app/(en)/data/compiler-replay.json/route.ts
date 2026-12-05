// bench/compiler/replay.json (the law compiler run), for the "How we check ourselves" card. Built at build time.
import { loadRepoFile } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json(loadRepoFile("bench/compiler/replay.json"));
}
