// /data/files/<name>: the research release files, saved under the manifest's own names so SHA256SUMS.txt matches.
import { serveReleaseFile } from "@/lib/ui/research-files";

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }): Promise<Response> {
  return serveReleaseFile((await ctx.params).file, (name) => name);
}
