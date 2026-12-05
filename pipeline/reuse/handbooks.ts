import { createHash } from "node:crypto";
import { decodeTextEntities, fiveGrams, tokenize } from "@/pipeline/reuse/text";
import type { ReuseDocumentMeta, ReusePage } from "@/pipeline/reuse/sentences";

const MINHASH_SIZE = 32;
const MINHASH_BANDS = MINHASH_SIZE / 2;
const MINHASH_BAND_ROWS = 2;
const MINHASH_BUCKET_LIMIT = 80;
const SHINGLE_SIZE = 5;

export type HandbookMember = {
  docId: string;
  title: string;
  schoolYear: string | null;
  districtCds: string | null;
  district: string | null;
  schools: ReuseDocumentMeta["schools"];
  pages: number[];
  words: number;
  fiveWordRuns: number;
};

export type SharedStretch = {
  docA: string;
  pageA: number;
  docB: string;
  pageB: number;
  exactSharedRuns: number;
  longestWords: number;
  sharedText: string;
  truncated: boolean;
  attributionLine: string | null;
};

export type HandbookFamily = {
  id: string;
  kind: "same-district" | "cross-district";
  districtCds: string | null;
  handbookCount: number;
  schoolCount: number;
  districtCount: number;
  earliestInOurData: string | null;
  members: HandbookMember[];
  sharedStretches: SharedStretch[];
};

type Fingerprint = { docId: string; hashes: Uint32Array; signature: Uint32Array; words: number };
type Pair = { a: string; b: string; bands: Set<number> };
type PageTokens = { page: number; words: string[]; source: string; spans: Array<[number, number]> };
type ExactOverlap = { sharedRuns: number; runsAtLeast5: number; runsAtLeast10: number; unionRuns: number; smallerRuns: number; words: number; pageA: number; startA: number; pageB: number; startB: number; text: string; attributionLine: string | null };

function wordHash(word: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < word.length; i += 1) hash = Math.imul(hash ^ word.charCodeAt(i), 0x01000193) >>> 0;
  return hash;
}

function mix32(value: number): number {
  let x = value >>> 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d) >>> 0;
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

export function fiveGramHashes(tokens: readonly string[]): number[] {
  if (tokens.length < SHINGLE_SIZE) return [];
  const values = tokens.map(wordHash);
  const base = 31;
  let power = 1;
  for (let i = 0; i < SHINGLE_SIZE; i += 1) power = Math.imul(power, base) >>> 0;
  let rolling = 0;
  const out: number[] = [];
  for (let i = 0; i < values.length; i += 1) {
    rolling = (Math.imul(rolling, base) + values[i]) >>> 0;
    if (i >= SHINGLE_SIZE) rolling = (rolling - Math.imul(values[i - SHINGLE_SIZE], power)) >>> 0;
    if (i >= SHINGLE_SIZE - 1) out.push(mix32(rolling));
  }
  return out;
}

function coefficients() {
  return Array.from({ length: MINHASH_SIZE }, (_, index) => ({
    a: mix32(0x9e3779b9 + index * 2) | 1,
    b: mix32(0x85ebca6b + index * 2 + 1),
  }));
}

const MINHASH_COEFFICIENTS = coefficients();

function fingerprint(docId: string, pages: readonly ReusePage[]): Fingerprint {
  const hashes = new Set<number>();
  let words = 0;
  for (const page of pages) {
    const tokens = tokenize(page.text);
    words += tokens.length;
    for (const hash of fiveGramHashes(tokens)) hashes.add(hash);
  }
  const sorted = Uint32Array.from(hashes).sort();
  const signature = new Uint32Array(MINHASH_SIZE);
  signature.fill(0xffffffff);
  for (const shingle of sorted) {
    for (let i = 0; i < MINHASH_SIZE; i += 1) {
      const { a, b } = MINHASH_COEFFICIENTS[i];
      const value = (Math.imul(a, shingle) + b) >>> 0;
      if (value < signature[i]) signature[i] = value;
    }
  }
  return { docId, hashes: sorted, signature, words };
}

function candidatePairs(fingerprints: readonly Fingerprint[]) {
  const buckets = new Map<string, number[]>();
  const pairBands = new Map<string, Pair>();
  let skippedBuckets = 0;
  for (let doc = 0; doc < fingerprints.length; doc += 1) {
    const signature = fingerprints[doc].signature;
    for (let band = 0; band < MINHASH_BANDS; band += 1) {
      const start = band * MINHASH_BAND_ROWS;
      const key = `${band}:${signature[start]}:${signature[start + 1]}`;
      const bucket = buckets.get(key);
      if (bucket) bucket.push(doc);
      else buckets.set(key, [doc]);
    }
  }
  for (const [bucket, docs] of buckets) {
    if (docs.length > MINHASH_BUCKET_LIMIT) { skippedBuckets += 1; continue; }
    const band = Number(bucket.slice(0, bucket.indexOf(":")));
    for (let i = 0; i < docs.length; i += 1) {
      for (let j = i + 1; j < docs.length; j += 1) {
        const left = fingerprints[docs[i]].docId;
        const right = fingerprints[docs[j]].docId;
        const key = left < right ? `${left}\0${right}` : `${right}\0${left}`;
        const pair = pairBands.get(key) ?? { a: left < right ? left : right, b: left < right ? right : left, bands: new Set<number>() };
        pair.bands.add(band);
        pairBands.set(key, pair);
      }
    }
  }
  return { pairs: [...pairBands.values()].filter((pair) => pair.bands.size >= 2), skippedBuckets };
}

function pageTokens(pages: readonly ReusePage[]): PageTokens[] {
  return pages.map((page) => {
    const source = decodeTextEntities(page.text).normalize("NFKC").replace(/([\p{L}\p{M}])[-‐‑]\s*\r?\n\s*(?=[\p{L}\p{M}])/gu, "$1");
    const spans = [...source.matchAll(/[\p{L}\p{M}\p{N}]+(?:['’‘][\p{L}\p{M}\p{N}]+)*/gu)].map((m) => [m.index!, m.index! + m[0].length] as [number, number]);
    return { page: page.page, words: tokenize(page.text), source, spans };
  });
}

function attributionLines(pages: readonly PageTokens[]): Map<string, { line: string; page: number }> {
  const out = new Map<string, { line: string; page: number }>();
  const sourceLine = /(?:published by|publisher\b|(?:association|society|council|foundation|organization|institute)\s+(?:of|for)\b|copyright|provided by|prepared by|©)/i;
  for (const page of pages) {
    for (const line of page.source.split(/\r?\n/).map((value) => value.trim()).filter((value) => value.length > 8 && value.length <= 200 && sourceLine.test(value))) {
      const normalized = tokenize(line).join(" ");
      if (normalized.split(" ").length >= 2 && !/[\w.+-]+@[\w-]+\.[\w.-]+|(?:\+?\d[\d ().-]{7,}\d)/.test(line)) out.set(normalized, { line, page: page.page });
    }
  }
  return out;
}

function exactOverlap(aPages: readonly PageTokens[], bPages: readonly PageTokens[]): ExactOverlap {
  const index = new Map<string, Array<{ page: number; pageIndex: number; offset: number }>>();
  let uniqueA = 0;
  for (let pageIndex = 0; pageIndex < aPages.length; pageIndex += 1) {
    const page = aPages[pageIndex];
    for (const [offset, gram] of fiveGrams(page.words).entries()) {
      const positions = index.get(gram);
      if (positions) positions.push({ page: page.page, pageIndex, offset });
      else { index.set(gram, [{ page: page.page, pageIndex, offset }]); uniqueA += 1; }
    }
  }
  const uniqueB = new Set<string>();
  const shared = new Set<string>();
  const runStarts = new Set<string>();
  const longRunStarts = new Set<string>();
  const attrsA = attributionLines(aPages);
  const attrsB = attributionLines(bPages);
  let best: ExactOverlap = { sharedRuns: 0, runsAtLeast5: 0, runsAtLeast10: 0, unionRuns: 0, smallerRuns: 0, words: 0, pageA: 1, startA: 0, pageB: 1, startB: 0, text: "", attributionLine: null };
  const matchedAttributions = [...attrsA.keys()].filter((key) => attrsB.has(key)).sort((x, y) => (attrsA.get(x)!.line.length - attrsB.get(y)!.line.length) - (attrsA.get(y)!.line.length - attrsB.get(x)!.line.length));

  for (let bPageIndex = 0; bPageIndex < bPages.length; bPageIndex += 1) {
    const bPage = bPages[bPageIndex];
    for (const [bOffset, gram] of fiveGrams(bPage.words).entries()) {
      uniqueB.add(gram);
      const positions = index.get(gram);
      if (!positions) continue;
      shared.add(gram);
      for (const position of positions) {
        const aPage = aPages[position.pageIndex];
        if ((position.offset > 0 && bOffset > 0 && aPage.words[position.offset - 1] === bPage.words[bOffset - 1])) continue;
        let run = 0;
        while (position.offset + run < aPage.words.length && bOffset + run < bPage.words.length
          && aPage.words[position.offset + run] === bPage.words[bOffset + run]) run += 1;
        const runKey = `${position.page}:${position.offset}:${bPage.page}:${bOffset}`;
        if (run >= 5) runStarts.add(runKey);
        if (run >= 10) longRunStarts.add(runKey);
        if (run <= best.words) continue;
        const sourceTokens = aPage.words.slice(position.offset, position.offset + run);
        const commonAttribution = matchedAttributions.find((key) => sourceTokens.join(" ").includes(key));
        const start = aPage.spans[position.offset]?.[0] ?? 0;
        const end = aPage.spans[position.offset + run - 1]?.[1] ?? start;
        best = {
          sharedRuns: 0, runsAtLeast5: 0, runsAtLeast10: 0, unionRuns: 0, smallerRuns: 0,
          words: run,
          pageA: aPage.page,
          startA: position.offset,
          pageB: bPage.page,
          startB: bOffset,
          text: aPage.source.slice(start, end),
          attributionLine: commonAttribution ? attrsA.get(commonAttribution)!.line : null,
        };
      }
    }
  }
  const sharedRuns = shared.size;
  return { ...best, sharedRuns, runsAtLeast5: runStarts.size, runsAtLeast10: longRunStarts.size, unionRuns: uniqueA + uniqueB.size - sharedRuns, smallerRuns: Math.min(uniqueA, uniqueB.size) };
}

class UnionFind {
  private readonly parents = new Map<string, string>();
  add(value: string) { if (!this.parents.has(value)) this.parents.set(value, value); }
  find(value: string): string {
    const parent = this.parents.get(value) ?? value;
    if (parent === value) return value;
    const root = this.find(parent);
    this.parents.set(value, root);
    return root;
  }
  union(a: string, b: string) {
    this.add(a); this.add(b);
    const x = this.find(a); const y = this.find(b);
    if (x !== y) this.parents.set(x < y ? y : x, x < y ? x : y);
  }
}

function outputId(kind: string, ids: readonly string[]) {
  return `hf-${createHash("sha256").update(`${kind}\n${[...ids].sort().join("\n")}`).digest("hex").slice(0, 16)}`;
}

function yearCompare(a: string | null, b: string | null) {
  if (!a) return 1;
  if (!b) return -1;
  return a.localeCompare(b);
}

const preview = (words: readonly string[], limit = 60) => ({ text: words.slice(0, limit).join(" "), truncated: words.length > limit });

/** MinHash five-word candidates, then exact word runs and exact five-gram Jaccard for each candidate pair. */
export function buildHandbookFamilies(input: {
  documents: ReadonlyMap<string, ReuseDocumentMeta>;
  docIds: readonly string[];
  readPages: (docId: string) => readonly ReusePage[];
}) {
  const fingerprints: Fingerprint[] = [];
  for (const docId of input.docIds) {
    const docPages = input.readPages(docId);
    const result = fingerprint(docId, docPages);
    if (result.hashes.length >= 8) fingerprints.push(result);
  }
  const byId = new Map(fingerprints.map((item) => [item.docId, item] as const));
  const { pairs: candidates, skippedBuckets } = candidatePairs(fingerprints);
  const sameDistrict = new UnionFind();
  const crossDistrict = new UnionFind();
  const accepted: Array<{ kind: "same-district" | "cross-district"; a: string; b: string; jaccard: number; smallerCoverage: number; overlap: ExactOverlap }> = [];
  const tokensByDoc = new Map<string, PageTokens[]>();
  const loadTokens = (docId: string) => {
    const prior = tokensByDoc.get(docId);
    if (prior) return prior;
    const value = pageTokens(input.readPages(docId));
    tokensByDoc.set(docId, value);
    if (tokensByDoc.size > 8) tokensByDoc.delete(tokensByDoc.keys().next().value!);
    return value;
  };

  for (const pair of candidates) {
    const aMeta = input.documents.get(pair.a);
    const bMeta = input.documents.get(pair.b);
    if (!aMeta || !bMeta) continue;
    if (!aMeta.districtCds || !bMeta.districtCds) continue;
    const kind: "same-district" | "cross-district" = aMeta.districtCds === bMeta.districtCds ? "same-district" : "cross-district";
    const overlap = exactOverlap(loadTokens(pair.a), loadTokens(pair.b));
    const jaccard = overlap.sharedRuns / Math.max(1, overlap.unionRuns);
    const smallerCoverage = overlap.sharedRuns / Math.max(1, overlap.smallerRuns);
    const minimumRun = kind === "same-district" ? 100 : 140;
    const minimumCoverage = kind === "same-district" ? 0.22 : 0.15;
    if (overlap.words < minimumRun || smallerCoverage < minimumCoverage) continue;
    const edge = { kind, a: pair.a, b: pair.b, jaccard: Number(jaccard.toFixed(4)), smallerCoverage: Number(smallerCoverage.toFixed(4)), overlap };
    accepted.push(edge);
    (kind === "same-district" ? sameDistrict : crossDistrict).union(pair.a, pair.b);
  }

  const families: HandbookFamily[] = [];
  for (const kind of ["same-district", "cross-district"] as const) {
    const union = kind === "same-district" ? sameDistrict : crossDistrict;
    const familyMembers = new Map<string, Set<string>>();
    const familyEdges = new Map<string, typeof accepted>();
    for (const edge of accepted.filter((item) => item.kind === kind)) {
      const root = union.find(edge.a);
      familyMembers.set(root, new Set([...(familyMembers.get(root) ?? []), edge.a, edge.b]));
      familyEdges.set(root, [...(familyEdges.get(root) ?? []), edge]);
    }
    for (const [root, memberIds] of familyMembers) {
      const ids = [...memberIds].sort();
      const edgeRows = familyEdges.get(root) ?? [];
      const members = ids.map((docId): HandbookMember => {
        const meta = input.documents.get(docId)!;
        const fp = byId.get(docId)!;
        const pages = edgeRows.flatMap((edge) => edge.a === docId ? [edge.overlap.pageA] : edge.b === docId ? [edge.overlap.pageB] : []);
        return { docId, title: meta.title, schoolYear: meta.schoolYear, districtCds: meta.districtCds, district: meta.district, schools: meta.schools, pages: [...new Set(pages)].sort((a, b) => a - b), words: fp.words, fiveWordRuns: fp.hashes.length };
      });
      const schools = new Set(members.flatMap((member) => member.schools.map((school) => school.cds)));
      const districts = new Set(members.map((member) => member.districtCds).filter((value): value is string => Boolean(value)));
      const sharedStretches = edgeRows.map((edge) => {
        const snippet = preview(edge.overlap.text.split(" "));
        return {
          docA: edge.a, pageA: edge.overlap.pageA, docB: edge.b, pageB: edge.overlap.pageB,
          jaccard: edge.jaccard, smallerBookCoverage: edge.smallerCoverage,
          exactSharedRuns: edge.overlap.sharedRuns, runsAtLeast5: edge.overlap.runsAtLeast5, runsAtLeast10: edge.overlap.runsAtLeast10, longestWords: edge.overlap.words,
          sharedText: snippet.text, truncated: snippet.truncated, attributionLine: edge.overlap.attributionLine,
        };
      }).sort((a, b) => b.longestWords - a.longestWords || b.smallerBookCoverage - a.smallerBookCoverage);
      const earliest = members.map((member) => member.schoolYear).filter((year): year is string => Boolean(year)).sort(yearCompare)[0] ?? null;
      families.push({
        id: outputId(kind, ids), kind, districtCds: kind === "same-district" ? members[0]?.districtCds ?? null : null,
        handbookCount: members.length, schoolCount: schools.size, districtCount: districts.size,
        earliestInOurData: earliest, members, sharedStretches,
      });
    }
  }
  families.sort((a, b) => b.handbookCount - a.handbookCount || b.schoolCount - a.schoolCount || a.id.localeCompare(b.id));
  return { families, stats: { documentsFingerprinted: fingerprints.length, candidatePairs: candidates.length, acceptedPairs: accepted.length, skippedCommonBuckets: skippedBuckets, minhashSize: MINHASH_SIZE, bands: MINHASH_BANDS, bucketLimit: MINHASH_BUCKET_LIMIT } };
}
