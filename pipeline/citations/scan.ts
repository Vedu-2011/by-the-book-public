export type CitationJurisdiction = "CA" | "IL";
export type CitationCode = "edc" | "pen" | "hsc" | "wic" | "gov" | "veh" | "ccr" | "ilcs";
export type CitationMention = {
  citationId: string;
  jurisdiction: CitationJurisdiction;
  code: CitationCode;
  /** California section number, or the full ILCS locator (including chapter and act) for Illinois. */
  section: string;
  subsection: string | null;
  page: number;
  raw: string;
  quote: string;
};

const CA_CODES: Array<{ code: Exclude<CitationCode, "ilcs">; label: RegExp }> = [
  { code: "edc", label: /\b(?:education|educ(?:ation)?\.?|ed\.?)\s+code\b|\bEC(?=\s*(?:§|sec(?:tion)?\.?|\d))/i },
  { code: "pen", label: /\b(?:penal|pen\.?)\s+code\b|\bPC(?=\s*(?:§|sec(?:tion)?\.?|\d))/i },
  { code: "hsc", label: /\bhealth\s*(?:&|and)\s*safety\s+code\b|\bH\s*&\s*S\s*(?:code)?(?=\s*(?:§|sec(?:tion)?\.?|\d))/i },
  { code: "wic", label: /\bwelfare\s+and\s+institutions\s+code\b|\bW\s*&\s*I\s*(?:code)?(?=\s*(?:§|sec(?:tion)?\.?|\d))/i },
  { code: "gov", label: /\bgovernment\s+code\b|\bGov\.?\s*Code\b|\bGC(?=\s*(?:§|sec(?:tion)?\.?|\d))/i },
  { code: "veh", label: /\bvehicle\s+code\b|\bVeh\.?\s*Code\b|\bVC(?=\s*(?:§|sec(?:tion)?\.?|\d))/i },
  { code: "ccr", label: /\b(?:Title\s+5|5\s+CCR|Cal(?:ifornia)?\s+Code\s+of\s+Regulations,?\s+(?:title\s+)?5)\b/i },
];

const CA_SECTION = String.raw`\d{1,5}(?:\.\d+)?[A-Za-z]?(?:\([A-Za-z0-9]+\))*`;
const IL_SECTION = String.raw`\d{1,5}(?:-\d{1,5})?(?:\.\d+)?[A-Za-z]?(?:\([A-Za-z0-9]+\))*`;
const SKIP_AFTER_LABEL = /^\s*(?:[([]\s*(?:EC|PC|H\s*&\s*S|W\s*&\s*I|GC|VC)\s*[)\]]\s*)?(?:(?:sections?|secs?\.?|subsections?)\s*)?(?:§{1,2}\s*)?/i;
const LIST = new RegExp(`^(${CA_SECTION}(?:\\s*(?:,|and|or|&)\\s*${CA_SECTION}|\\s*(?:-|–|—|through|to)\\s*${CA_SECTION})*)`, "i");
const WORDS = /\b[\p{L}\p{N}][\p{L}\p{N}'’.-]*\b/gu;

function quoteAround(text: string, start: number, end: number, maxWords = 55): string {
  const before = text.slice(0, start);
  const after = text.slice(end);
  const beforeWords = [...before.matchAll(WORDS)];
  const afterWords = [...after.matchAll(WORDS)];
  const left = beforeWords.slice(-Math.floor(maxWords / 2));
  const right = afterWords.slice(0, maxWords - left.length);
  const from = left[0]?.index ?? start;
  const to = right.at(-1) ? (right.at(-1)!.index! + right.at(-1)![0].length) : end;
  const quote = text.slice(from, to).replace(/\s+/g, " ").trim();
  return redactContactDetails(quote || text.slice(start, end).replace(/\s+/g, " ").trim());
}

function redactContactDetails(quote: string): string {
  return quote
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email omitted]")
    .replace(/(^|[^0-9])(?:\+\d{1,3}|00\d{1,3})(?:[\s().-]*\d){6,17}(?!\d)/g, "$1[phone omitted]")
    .replace(/(^|[^0-9])(?:\+?1[ .-]?)?(?:\(\d{3}\)|\d{3})[ .-]?\d{3}[ .-]?\d{4}\b/g, "$1[phone omitted]");
}

function splitList(list: string, tokenPattern: string, expandRanges: boolean): string[] {
  const matches = [...list.matchAll(new RegExp(tokenPattern, "gi"))];
  const out: string[] = [];
  for (let i = 0; i < matches.length; i++) {
    const token = matches[i][0];
    const next = matches[i + 1];
    const separator = next ? list.slice(matches[i].index! + token.length, next.index) : "";
    if (expandRanges && next && /^(?:\s*(?:-|–|—|through|to)\s*)$/i.test(separator) && /^\d+$/.test(token) && /^\d+$/.test(next[0])) {
      const start = Number(token);
      const tail = next[0];
      let finish = Number(tail);
      if (tail.length < token.length) {
        const magnitude = 10 ** tail.length;
        finish = Math.floor(start / magnitude) * magnitude + Number(tail);
        if (finish < start) finish += magnitude;
      }
      if (finish >= start && finish - start <= 100) {
        for (let section = start; section <= finish; section++) out.push(String(section));
        i++;
        continue;
      }
    }
    out.push(token);
  }
  return [...new Set(out)];
}

function parseSection(raw: string): { section: string; subsection: string | null } {
  const match = raw.match(/^([\d.]+[A-Za-z]?)(.*)$/);
  const section = match?.[1] ?? raw;
  return { section, subsection: match?.[2]?.replace(/[()]/g, "") || null };
}

function mention(jurisdiction: CitationJurisdiction, code: CitationCode, sectionRaw: string, page: number, text: string, start: number, end: number): CitationMention {
  const parsed = jurisdiction === "IL" ? { section: sectionRaw, subsection: null } : parseSection(sectionRaw);
  const citationId = jurisdiction === "IL"
    ? `il-${sectionRaw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+$/g, "")}`
    : `ca-${code}-${parsed.section.toLowerCase().replace(/\./g, "-")}${parsed.subsection ? `-sub-${parsed.subsection.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` : ""}`;
  return { citationId, jurisdiction, code, section: parsed.section, subsection: parsed.subsection, page, raw: sectionRaw, quote: quoteAround(text, start, end) };
}

/** Pull statute references from one saved handbook page. It preserves the source page and short quote for audit. */
export function scanCitationPage(jurisdiction: CitationJurisdiction, page: number, text: string): CitationMention[] {
  const out: CitationMention[] = [];
  if (jurisdiction === "IL") {
    const il = /\b(\d{1,3})\s+ILCS\s+(\d+)\s*\/\s*(\d{1,5}(?:-\d{1,5})?(?:\.\d+)?[A-Za-z]?(?:\([A-Za-z0-9]+\))*(?:\s*(?:,|and|&)\s*\d{1,5}(?:-\d{1,5})?(?:\.\d+)?[A-Za-z]?(?:\([A-Za-z0-9]+\))*)*)/gi;
    for (const match of text.matchAll(il)) {
      const rawList = match[3] ?? "";
      const prefix = `${match[1]} ILCS ${match[2]}`;
      const sectionTokens = rawList.match(new RegExp(IL_SECTION, "gi")) ?? [];
      const start = match.index!;
      for (const raw of sectionTokens) {
        const fullCitation = `${prefix}/${raw}`;
        out.push({ ...mention("IL", "ilcs", fullCitation, page, text, start, start + match[0].length), citationId: `il-${fullCitation.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-+$/g, "")}` });
      }
    }
  } else {
    for (const { code, label } of CA_CODES) {
      for (const match of text.matchAll(new RegExp(label.source, `${label.flags.replaceAll("g", "")}g`))) {
        const after = text.slice(match.index! + match[0].length);
        const prefixSkip = after.match(SKIP_AFTER_LABEL)?.[0] ?? "";
        const list = after.slice(prefixSkip.length).match(LIST)?.[1];
        if (!list) continue;
        const start = match.index!;
        const end = start + match[0].length + prefixSkip.length + list.length;
        const expanded = splitList(list, CA_SECTION, true);
        for (const raw of expanded) out.push(mention("CA", code, raw, page, text, start, end));
      }
    }
  }
  return out;
}
