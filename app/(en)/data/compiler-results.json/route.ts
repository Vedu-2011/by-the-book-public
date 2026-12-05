// bench/compiler/results.json (the law compiler run), for the "How we check ourselves" card. Built at build time.
import { loadRepoFile } from "@/lib/ui/data";

export function GET(): Response {
  return Response.json(loadRepoFile("bench/compiler/results.json"));
}
