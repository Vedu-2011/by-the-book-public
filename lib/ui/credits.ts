// Reads docs/CREDITS.md (Markdown tables under "## " headings) into simple lists for /method.
export interface Credit {
  name: string;
  url: string | null;
  usedFor: string;
}

export interface CreditSection {
  title: string;
  items: Credit[];
}

const LINK = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)(.*)$/;

function cells(line: string): string[] {
  return line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
}

/** "[Next.js](https://nextjs.org) (template)" → name "Next.js (template)", url. Other links in the cell become plain text. */
function nameCell(cell: string): { name: string; url: string | null } {
  const m = LINK.exec(cell);
  const strip = (s: string) => s.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/`/g, "").trim();
  if (!m) return { name: strip(cell), url: null };
  return { name: strip(`${m[1]}${m[3]}`), url: m[2] };
}

export function parseCredits(markdown: string): CreditSection[] {
  const sections: CreditSection[] = [];
  let current: CreditSection | null = null;
  let usedForCol = -1;
  for (const line of markdown.split("\n")) {
    if (line.startsWith("## ")) {
      current = { title: line.slice(3).trim(), items: [] };
      sections.push(current);
      usedForCol = -1;
      continue;
    }
    if (!current || !line.trim().startsWith("|")) continue;
    const row = cells(line);
    if (row.every((c) => /^:?-+:?$/.test(c))) continue; // the |---| line
    if (usedForCol === -1) {
      usedForCol = row.findIndex((c) => /used for/i.test(c));
      if (usedForCol === -1) usedForCol = row.length - 1;
      continue; // the header line
    }
    const { name, url } = nameCell(row[0] ?? "");
    if (name) current.items.push({ name, url, usedFor: nameCell(row[usedForCol] ?? "").name });
  }
  return sections.filter((s) => s.items.length > 0);
}
