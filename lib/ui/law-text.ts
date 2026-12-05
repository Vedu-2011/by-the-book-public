// Turns a saved law file (engine/laws/*.md) into blocks for the rule page. No Markdown library:
// the files are plain text with optional "#" headings, separated by blank lines.
export interface LawBlock {
  kind: "heading" | "paragraph";
  text: string;
}

export function lawBlocks(file: string): LawBlock[] {
  return file
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .flatMap((block): LawBlock[] => {
      const [first, ...rest] = block.split("\n");
      const heading = /^#{1,6}\s+(.*)$/.exec(first);
      const paragraph = (lines: string[]): LawBlock[] =>
        lines.length ? [{ kind: "paragraph", text: lines.map((l) => l.trim()).join(" ") }] : [];
      if (!heading) return paragraph([first, ...rest]);
      return [{ kind: "heading", text: heading[1].trim() }, ...paragraph(rest)];
    });
}

const OFFICIAL_HOSTS = new Set(["leginfo.legislature.ca.gov"]);

export function isOfficialLawUrl(url: string): boolean {
  try {
    return OFFICIAL_HOSTS.has(new URL(url).hostname);
  } catch {
    return false;
  }
}
