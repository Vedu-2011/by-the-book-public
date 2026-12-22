// Serves the files in public-data/research. Only names listed in MANIFEST.json can be asked for.
// Kept as before for links already shared: files save as "by-the-book-<name>". /data/files saves the plain names.
import { downloadName } from "@/lib/ui/research";
import { serveReleaseFile } from "@/lib/ui/research-files";

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }): Promise<Response> {
  return serveReleaseFile((await ctx.params).file, downloadName);
}
