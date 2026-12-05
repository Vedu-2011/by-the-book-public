// Which school year is this handbook for? Looks at the file name, then the title, then the first two pages; the first
// place that names exactly one school year wins. The cover (the first lines of page 1) overrides that only with a NEWER
// year: files get reused under old names ("2023-2024_Handbook.pdf" whose cover says 2024/2025), while an old cover in a
// newly named file ("BCS26-27…" with "2025-26" on the cover) is a cover nobody updated. Two different years in the file name or title,
// or no clear winner in the text → null ("unsure"). We never guess.
import { yearsMentioned } from "../find/score";

const MIN_YEAR = 2010;
const MAX_YEAR = 2035;

function format(start: number): string {
  return `${start}-${String(start + 1).slice(2)}`;
}

function plausible(years: number[]): number[] {
  return [...new Set(years)].filter((y) => y >= MIN_YEAR && y <= MAX_YEAR);
}

/** In the text: the most-mentioned year, if it is mentioned at least twice as often as any other. */
function dominantYear(text: string): number | null {
  const counts = new Map<number, number>();
  for (const m of text.matchAll(/(?<!\d)(20\d{2})\s*[-–—/]\s*(20)?(\d{2})(?!\d)/g)) {
    const start = Number(m[1]);
    if (Number(`20${m[3]}`) !== start + 1 || start < MIN_YEAR || start > MAX_YEAR) continue;
    counts.set(start, (counts.get(start) ?? 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (ranked.length === 0) return null;
  if (ranked.length === 1) return ranked[0][0];
  return ranked[0][1] >= 2 * ranked[1][1] ? ranked[0][0] : null;
}

/** Lines of page 1 that count as its cover. */
const COVER_LINES = 8;
const NOT_THIS_YEAR = /\b(next|last|previous|prior|future)\s+(school\s+)?year\b/i;

/** The one school year printed on the cover ("2024/2025", "2020-2021"), or null if none or more than one. */
function coverYear(firstPages: string): number | null {
  const cover = firstPages.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, COVER_LINES)
    .filter((line) => !NOT_THIS_YEAR.test(line)) // an editing note ("FOR NEXT YEAR: 2027-28") is not the book's year
    .join("\n");
  const starts = new Set<number>();
  for (const m of cover.matchAll(/(?<!\d)(20\d{2})\s*[-–—/]\s*(20)?(\d{2})(?!\d)/g)) {
    const start = Number(m[1]);
    if (Number(`20${m[3]}`) === start + 1 && start >= MIN_YEAR && start <= MAX_YEAR) starts.add(start);
  }
  return starts.size === 1 ? [...starts][0] : null;
}

/**
 * A saved year re-checked against the cover: the cover's year when it is newer than the saved one (or none was saved),
 * else the saved year unchanged. Used to fix years of files already crawled.
 */
export function recheckSchoolYear(saved: string | null, firstPages: string): string | null {
  const cover = coverYear(firstPages);
  const savedStart = saved === null ? null : Number(saved.slice(0, 4));
  return cover !== null && (savedStart === null || cover > savedStart) ? format(cover) : saved;
}

export function detectSchoolYear(fileName: string, title: string, firstPages: string): string | null {
  const named = yearFromNameOrText(fileName, title, firstPages);
  const cover = coverYear(firstPages);
  if (cover !== null && (named === null || cover > named)) return format(cover);
  return named === null ? null : format(named);
}

function yearFromNameOrText(fileName: string, title: string, firstPages: string): number | null {
  for (const source of [fileName, title]) {
    const years = plausible(yearsMentioned(source.toLowerCase()));
    if (years.length === 1) return years[0];
    if (years.length > 1) return null;
  }
  return dominantYear(firstPages);
}

/** File name part of a URL, decoded ("2025-26 Handbook.pdf"). */
export function fileNameOf(url: string): string {
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop() ?? "";
    return decodeURIComponent(last);
  } catch {
    return "";
  }
}
