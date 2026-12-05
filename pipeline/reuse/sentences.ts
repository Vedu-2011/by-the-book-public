import { createHash } from "node:crypto";
import { alignWords, fiveGrams, isCloseSentenceMatch, normalizedWords, splitSentences, tokenize, type Alignment } from "@/pipeline/reuse/text";

export type ReuseSource = {
  id: string;
  kind: "finding" | "deadlaw";
  docId: string;
  page: number;
  ruleId: string;
  level: "clear" | "possible" | null;
  schoolYear: string | null;
  quote: string;
};

export type ReuseSchool = { cds: string; name: string; districtCds: string; district: string };
export type ReuseDocumentMeta = {
  docId: string;
  title: string;
  schoolYear: string | null;
  districtCds: string | null;
  district: string | null;
  schools: ReuseSchool[];
};
export type ReusePage = { docId: string; page: number; text: string };

export type SentenceFamilyMember = {
  docId: string;
  title: string;
  page: number;
  schoolYear: string | null;
  districtCds: string | null;
  district: string | null;
  schools: ReuseSchool[];
  text: string;
  normalized: string;
  differencesFromWording: Array<{ commonWords: string; memberWords: string }>;
  words: number;
  alignmentScore: number;
  similarity: number;
  shorterCoverage: number;
  longestExactRun: number;
  sourceIds: string[];
};

export type SentenceFamily = {
  id: string;
  wording: string;
  earliestInOurData: string | null;
  variantCount: number;
  handbookCount: number;
  schoolCount: number;
  districtCount: number;
  ruleIds: string[];
  members: SentenceFamilyMember[];
};

type SeedVariant = { normalized: string; text: string; words: string[]; sources: ReuseSource[] };
type MemberMatch = { page: ReusePage; text: string; normalized: string; words: string[]; alignment: Alignment; seedVariant: string; sourceIds: string[] };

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
    const left = this.find(a); const right = this.find(b);
    if (left !== right) this.parents.set(left < right ? right : left, left < right ? left : right);
  }
}

function familyId(variants: readonly string[]): string {
  return `sf-${createHash("sha256").update([...variants].sort().join("\n")).digest("hex").slice(0, 16)}`;
}

function memberKey(docId: string, page: number, normalized: string) {
  return `${docId}\0${page}\0${normalized}`;
}

function differencesFromWording(common: readonly string[], member: readonly string[]) {
  const width = member.length + 1;
  const lcs = new Uint16Array((common.length + 1) * width);
  for (let i = common.length - 1; i >= 0; i -= 1) for (let j = member.length - 1; j >= 0; j -= 1) {
    lcs[i * width + j] = common[i] === member[j] ? lcs[(i + 1) * width + j + 1] + 1 : Math.max(lcs[(i + 1) * width + j], lcs[i * width + j + 1]);
  }
  const out: Array<{ commonWords: string; memberWords: string }> = [];
  let i = 0; let j = 0;
  while (i < common.length || j < member.length) {
    if (i < common.length && j < member.length && common[i] === member[j]) { i += 1; j += 1; continue; }
    const removed: string[] = []; const added: string[] = [];
    while (i < common.length || j < member.length) {
      if (i < common.length && j < member.length && common[i] === member[j]) break;
      if (i < common.length && (j >= member.length || lcs[(i + 1) * width + j] >= lcs[i * width + j + 1])) removed.push(common[i++]);
      else if (j < member.length) added.push(member[j++]);
    }
    out.push({ commonWords: removed.join(" "), memberWords: added.join(" ") });
  }
  return out;
}

/** Find matching sentences in one pass over the saved pages, using five-word runs to shortlist alignments. */
export function buildSentenceFamilies(input: {
  sources: readonly ReuseSource[];
  pages: Iterable<ReusePage>;
  documents: ReadonlyMap<string, ReuseDocumentMeta>;
}): SentenceFamily[] {
  const seeds = new Map<string, SeedVariant>();
  for (const source of input.sources) {
    for (const sentence of splitSentences(source.quote)) {
      const normalized = normalizedWords(sentence);
      const words = tokenize(sentence);
      if (!normalized || words.length < 5) continue;
      const prior = seeds.get(normalized);
      if (prior) prior.sources.push(source);
      else seeds.set(normalized, { normalized, text: sentence, words, sources: [source] });
    }
  }

  const seedByGram = new Map<string, string[]>();
  const variants = new UnionFind();
  for (const seed of seeds.values()) {
    variants.add(seed.normalized);
    for (const gram of new Set(fiveGrams(seed.words))) seedByGram.set(gram, [...(seedByGram.get(gram) ?? []), seed.normalized]);
  }

  const matches = new Map<string, MemberMatch>();
  for (const page of input.pages) {
    for (const sentence of splitSentences(page.text)) {
      const words = tokenize(sentence);
      if (words.length < 5) continue;
      const normalized = words.join(" ");
      const candidateSeeds = new Set<string>();
      for (const gram of new Set(fiveGrams(words))) {
        for (const seed of seedByGram.get(gram) ?? []) candidateSeeds.add(seed);
      }
      if (candidateSeeds.size === 0) continue;
      const accepted: Array<{ seed: SeedVariant; alignment: Alignment }> = [];
      for (const normalizedSeed of candidateSeeds) {
        const seed = seeds.get(normalizedSeed)!;
        const alignment = alignWords(seed.words, words);
        if (!isCloseSentenceMatch(alignment)) continue;
        accepted.push({ seed, alignment });
      }
      if (accepted.length === 0) continue;
      for (let i = 1; i < accepted.length; i += 1) variants.union(accepted[0].seed.normalized, accepted[i].seed.normalized);
      for (const { seed, alignment } of accepted) {
        const key = memberKey(page.docId, page.page, normalized);
        // A seed can match many other books, but its finding evidence belongs only to its own document/page.
        const sources = seed.sources.filter((source) => source.docId === page.docId && source.page === page.page).map((source) => source.id);
        const previous = matches.get(key);
        if (!previous || alignment.normalizedScore > previous.alignment.normalizedScore) {
          matches.set(key, { page, text: sentence, normalized, words, alignment, seedVariant: seed.normalized, sourceIds: sources });
        } else {
          previous.sourceIds = [...new Set([...previous.sourceIds, ...sources])];
          variants.union(previous.seedVariant, seed.normalized);
        }
      }
    }
  }

  // Include every source quote even if its saved page text was unavailable or segmentation differed.
  for (const seed of seeds.values()) {
    for (const source of seed.sources) {
      const key = memberKey(source.docId, source.page, seed.normalized);
      if (matches.has(key)) {
        matches.get(key)!.sourceIds = [...new Set([...matches.get(key)!.sourceIds, source.id])];
        continue;
      }
      const page: ReusePage = { docId: source.docId, page: source.page, text: source.quote };
      matches.set(key, {
        page, text: seed.text, normalized: seed.normalized, words: seed.words,
        alignment: { score: seed.words.length * 2, normalizedScore: 1, longestExactRun: seed.words.length, matchedWords: seed.words.length, shorterCoverage: 1, aStart: 0, aEnd: seed.words.length, bStart: 0, bEnd: seed.words.length },
        seedVariant: seed.normalized, sourceIds: [source.id],
      });
    }
  }

  const groupedSeeds = new Map<string, string[]>();
  for (const normalized of seeds.keys()) {
    const root = variants.find(normalized);
    groupedSeeds.set(root, [...(groupedSeeds.get(root) ?? []), normalized]);
  }
  const groupedMatches = new Map<string, MemberMatch[]>();
  for (const match of matches.values()) {
    const root = variants.find(match.seedVariant);
    groupedMatches.set(root, [...(groupedMatches.get(root) ?? []), match]);
  }

  const families: SentenceFamily[] = [];
  for (const [root, seedVariants] of groupedSeeds) {
    const familyMatches = groupedMatches.get(root) ?? [];
    const wordingCounts = new Map<string, { text: string; count: number }>();
    for (const match of familyMatches) {
      const current = wordingCounts.get(match.normalized);
      wordingCounts.set(match.normalized, { text: match.text, count: (current?.count ?? 0) + 1 });
    }
    const wording = [...wordingCounts.entries()].sort((a, b) => b[1].count - a[1].count || a[0].localeCompare(b[0]))[0]?.[1].text
      ?? seeds.get(seedVariants[0])!.text;
    const members: SentenceFamilyMember[] = familyMatches.map((match) => {
      const doc = input.documents.get(match.page.docId);
      return {
        docId: match.page.docId,
        title: doc?.title ?? "",
        page: match.page.page,
        schoolYear: doc?.schoolYear ?? null,
        districtCds: doc?.districtCds ?? null,
        district: doc?.district ?? null,
        schools: doc?.schools ?? [],
        text: match.text,
        normalized: match.normalized,
        differencesFromWording: differencesFromWording(tokenize(wording), match.words),
        words: match.words.length,
        alignmentScore: match.alignment.score,
        similarity: Number(match.alignment.normalizedScore.toFixed(4)),
        shorterCoverage: Number(match.alignment.shorterCoverage.toFixed(4)),
        longestExactRun: match.alignment.longestExactRun,
        sourceIds: [...new Set(match.sourceIds)].sort(),
      };
    }).sort((a, b) => a.docId.localeCompare(b.docId) || a.page - b.page || a.normalized.localeCompare(b.normalized));
    const schools = new Set(members.flatMap((member) => member.schools.map((school) => school.cds)));
    const districts = new Set(members.map((member) => member.districtCds).filter((value): value is string => Boolean(value)));
    const ruleIds = new Set(seedVariants.flatMap((variant) => seeds.get(variant)!.sources.map((source) => source.ruleId)));
    const earliestInOurData = members.map((member) => member.schoolYear).filter((year): year is string => Boolean(year)).sort()[0] ?? null;
    families.push({
      id: familyId(seedVariants), wording, earliestInOurData, variantCount: new Set(familyMatches.map((match) => match.normalized)).size,
      handbookCount: new Set(members.map((member) => member.docId)).size,
      schoolCount: schools.size,
      districtCount: districts.size,
      ruleIds: [...ruleIds].sort(),
      members,
    });
  }
  return families.sort((a, b) => b.handbookCount - a.handbookCount || b.schoolCount - a.schoolCount || a.id.localeCompare(b.id));
}
