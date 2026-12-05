const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", apos: "'", gt: ">", hellip: "…", ldquo: "“", lsquo: "‘", lt: "<", mdash: "—", nbsp: " ", ndash: "–", quot: '"', rdquo: "”", rsquo: "’",
};

export function decodeTextEntities(value: string): string {
  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(entity.startsWith("#x") ? 2 : 1), entity.startsWith("#x") ? 16 : 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? whole;
  });
}

/** Normalize only formatting noise that does not change the words. */
export function tokenize(value: string): string[] {
  const decoded = decodeTextEntities(value)
    .normalize("NFKC")
    .replace(/([\p{L}\p{M}])[-‐‑]\s*\r?\n\s*(?=[\p{L}\p{M}])/gu, "$1")
    .replace(/[’‘]/g, "'")
    .toLocaleLowerCase("en-US");
  return decoded.match(/[\p{L}\p{M}\p{N}]+(?:'[\p{L}\p{M}\p{N}]+)*/gu) ?? [];
}

export function normalizedWords(value: string): string {
  return tokenize(value).join(" ");
}

/** Remove contact details before reuse text is published. */
export function maskContactDetails(value: string): string {
  return value
    .replace(/[\w.!#$%&'*+/=?^`{|}~-]+@[\w](?:[\w-]*[\w])?(?:\.[\w](?:[\w-]*[\w])?)+/gi, "[e-mail]")
    .replace(/(?<![\d.])(?:\+?1(?:[ \t.-]|\r?\n[ \t]*)?)?(?:\(\s*\d{3}\s*\)|\d{3})(?:[ \t.-]|\r?\n[ \t]*)?\d{3}(?:[ \t.-]|\r?\n[ \t]*)?\d{4}\b(?!\d)/g, "[phone]");
}

export function fiveGrams(words: readonly string[]): string[] {
  if (words.length < 5) return [];
  const out: string[] = [];
  for (let i = 0; i <= words.length - 5; i += 1) out.push(words.slice(i, i + 5).join("\u001f"));
  return out;
}

const SENTENCE_SEGMENTER = new Intl.Segmenter("en", { granularity: "sentence" });

export function splitSentences(value: string): string[] {
  return [...SENTENCE_SEGMENTER.segment(decodeTextEntities(value))]
    .map(({ segment }) => segment.replace(/\s+/g, " ").trim())
    .filter((segment) => tokenize(segment).length > 0);
}

export type Alignment = {
  score: number;
  normalizedScore: number;
  longestExactRun: number;
  matchedWords: number;
  shorterCoverage: number;
  aStart: number;
  aEnd: number;
  bStart: number;
  bEnd: number;
};

/** Smith–Waterman local alignment: exact word +2, mismatch −1, gap −1. */
export function alignWords(a: readonly string[], b: readonly string[]): Alignment {
  const cols = b.length + 1;
  const scores = new Int16Array((a.length + 1) * cols);
  const directions = new Uint8Array(scores.length); // 1 diagonal, 2 up, 3 left
  let best = 0;
  let bestI = 0;
  let bestJ = 0;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const at = i * cols + j;
      const diagonal = scores[(i - 1) * cols + j - 1] + (a[i - 1] === b[j - 1] ? 2 : -1);
      const up = scores[(i - 1) * cols + j] - 1;
      const left = scores[i * cols + j - 1] - 1;
      const score = Math.max(0, diagonal, up, left);
      scores[at] = score;
      directions[at] = score === 0 ? 0 : score === diagonal ? 1 : score === up ? 2 : 3;
      if (score > best) { best = score; bestI = i; bestJ = j; }
    }
  }

  let i = bestI;
  let j = bestJ;
  let matchedWords = 0;
  let exactRun = 0;
  let longestExactRun = 0;
  let aStart = i;
  let bStart = j;
  while (i > 0 && j > 0) {
    const at = i * cols + j;
    const direction = directions[at];
    if (direction === 0 || scores[at] === 0) break;
    if (direction === 1) {
      if (a[i - 1] === b[j - 1]) { matchedWords += 1; exactRun += 1; }
      else { longestExactRun = Math.max(longestExactRun, exactRun); exactRun = 0; }
      i -= 1;
      j -= 1;
    } else if (direction === 2) {
      longestExactRun = Math.max(longestExactRun, exactRun);
      exactRun = 0;
      i -= 1;
    } else {
      longestExactRun = Math.max(longestExactRun, exactRun);
      exactRun = 0;
      j -= 1;
    }
    aStart = i;
    bStart = j;
  }
  longestExactRun = Math.max(longestExactRun, exactRun);
  return {
    score: best,
    normalizedScore: best / Math.max(1, 2 * Math.max(a.length, b.length)),
    longestExactRun,
    matchedWords,
    shorterCoverage: matchedWords / Math.max(1, Math.min(a.length, b.length)),
    aStart,
    aEnd: bestI,
    bStart,
    bEnd: bestJ,
  };
}

export const SENTENCE_MATCH_MIN_RUN = 5;
export const SENTENCE_MATCH_MIN_SCORE = 0.72;
export const SENTENCE_MATCH_MIN_ALIGNED_WORDS = 8;
export const SENTENCE_MATCH_MIN_SHORTER_COVERAGE = 0.8;

export function isCloseSentenceMatch(alignment: Alignment): boolean {
  return alignment.longestExactRun >= SENTENCE_MATCH_MIN_RUN && (
    alignment.normalizedScore >= SENTENCE_MATCH_MIN_SCORE
    || (alignment.matchedWords >= SENTENCE_MATCH_MIN_ALIGNED_WORDS && alignment.shorterCoverage >= SENTENCE_MATCH_MIN_SHORTER_COVERAGE)
  );
}
