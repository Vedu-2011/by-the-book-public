// Internet Archive CDX answers → a clean list of distinct saved copies. Pure functions, no network.
// API notes: docs/ARCHIVE.md.

export const CDX_ENDPOINT = "https://web.archive.org/cdx/search/cdx";
export const WAYBACK_HOST = "web.archive.org";

export type Snapshot = {
  /** 14-digit Wayback timestamp, UTC: yyyyMMddhhmmss */
  timestamp: string;
  /** The link as the Archive saw it (may differ from ours by a trailing slash or "?") */
  original: string;
  mimetype: string;
  digest: string;
  length: number | null;
};

const CDX_FIELDS = ["timestamp", "original", "mimetype", "statuscode", "digest", "length"] as const;

/** Exact-link lookup (never a whole-site or prefix lookup: those time out). Only 200 answers, duplicates collapsed. */
export function cdxQueryUrl(link: string): string {
  const params = new URLSearchParams({
    url: link,
    output: "json",
    fl: CDX_FIELDS.join(","),
    filter: "statuscode:200",
    collapse: "digest",
  });
  return `${CDX_ENDPOINT}?${params.toString()}`;
}

/** The raw file as the school served it ("id_" = no Wayback toolbar or rewritten links). */
export function rawCopyUrl(snapshot: Pick<Snapshot, "timestamp" | "original">): string {
  return `https://${WAYBACK_HOST}/web/${snapshot.timestamp}id_/${snapshot.original}`;
}

/** The normal Wayback page a person can open to see the copy. */
export function viewCopyUrl(snapshot: Pick<Snapshot, "timestamp" | "original">): string {
  return `https://${WAYBACK_HOST}/web/${snapshot.timestamp}/${snapshot.original}`;
}

/** Same file for counting and stories: ignores http vs https, host case, "www.", a trailing "/" or "?". */
export function sameLinkKey(link: string): string {
  const u = new URL(link);
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const pathname = u.pathname.replace(/\/+$/, "");
  return `${host}${pathname}${u.search.replace(/^\?$/, "")}`;
}

/** "20240912095831" → "2024-09-12" */
export function timestampToDate(timestamp: string): string {
  if (!/^\d{14}$/.test(timestamp)) throw new Error(`Not a 14-digit Wayback timestamp: ${timestamp}`);
  return `${timestamp.slice(0, 4)}-${timestamp.slice(4, 6)}-${timestamp.slice(6, 8)}`;
}

/**
 * Parses `output=json` (a header row, then one row per capture). An empty body means "no copies".
 * collapse=digest only drops ADJACENT repeats, so repeats are dropped again here (earliest copy kept).
 */
export function parseCdx(body: string): Snapshot[] {
  const trimmed = body.trim();
  if (!trimmed) return [];
  const rows: unknown = JSON.parse(trimmed);
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const header: unknown = rows[0];
  if (!Array.isArray(header)) throw new Error("CDX answer has no header row");
  const col = (name: string) => header.indexOf(name);
  const iTs = col("timestamp");
  const iOrig = col("original");
  const iMime = col("mimetype");
  const iStatus = col("statuscode");
  const iDigest = col("digest");
  const iLen = col("length");
  if (iTs < 0 || iOrig < 0 || iDigest < 0) throw new Error("CDX answer is missing timestamp, original or digest");

  const seen = new Set<string>();
  const out: Snapshot[] = [];
  const sorted = rows.slice(1).filter(Array.isArray).sort((a, b) => String(a[iTs]).localeCompare(String(b[iTs])));
  for (const row of sorted) {
    const timestamp = String(row[iTs] ?? "");
    const digest = String(row[iDigest] ?? "");
    if (!/^\d{14}$/.test(timestamp) || !digest) continue;
    if (iStatus >= 0 && String(row[iStatus]) !== "200") continue;
    if (seen.has(digest)) continue;
    seen.add(digest);
    const length = iLen >= 0 ? Number(row[iLen]) : NaN;
    out.push({
      timestamp,
      original: String(row[iOrig]),
      mimetype: iMime >= 0 ? String(row[iMime]) : "",
      digest,
      length: Number.isFinite(length) ? length : null,
    });
  }
  return out;
}
