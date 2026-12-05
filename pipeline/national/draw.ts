export type CensusRegion = "Northeast" | "Midwest" | "South" | "West";
export type LocaleGroup = "city" | "suburb" | "town" | "rural";
export type District = {
  leaid: string; name: string; state: string; website: string | null; locale: LocaleGroup;
  enrollment: number | null; stratum: `${CensusRegion}-${LocaleGroup}`;
};
export type SampledDistrict = District & { weight: number; reserve: boolean };

const REGION = Object.fromEntries([
  ["Northeast", "CT ME MA NH RI VT NJ NY PA"],
  ["Midwest", "IL IN MI OH WI IA KS MN MO NE ND SD"],
  ["South", "DE FL GA MD NC SC VA DC WV AL KY MS TN AR LA OK TX"],
  ["West", "AZ CO ID MT NV NM UT WY AK CA HI OR WA"],
].flatMap(([region, states]) => (states as string).split(" ").map((state) => [state, region]))) as Record<string, CensusRegion>;

export function censusRegion(state: string): CensusRegion {
  const region = censusRegionOrNull(state);
  if (!region) throw new Error(`No Census region for state ${state}`);
  return region;
}

export function censusRegionOrNull(state: string): CensusRegion | null { return REGION[state] ?? null; }

/** Seeded sfc32 with a stable string hash, independent of Node/runtime versions. */
function randomFor(seed: string): () => number {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let a = h >>> 0, b = (h ^ 0x9e3779b9) >>> 0, c = (h ^ 0x243f6a88) >>> 0, d = (h ^ 0xb7e15162) >>> 0;
  return () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    const t = (a + b | 0) + d | 0;
    d = d + 1 | 0; a = b ^ b >>> 9; b = c + (c << 3) | 0; c = c << 21 | c >>> 11; c = c + t | 0;
    return (t >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Largest-remainder proportional allocation with a hard floor for every nonempty stratum. */
export function allocate(counts: Map<string, number>, total: number, floor = 20): Map<string, number> {
  const entries = [...counts].filter(([, n]) => n > 0).sort(([a], [b]) => a.localeCompare(b));
  if (entries.some(([, n]) => n < floor)) throw new Error(`A stratum has fewer than ${floor} districts`);
  if (total < entries.length * floor) throw new Error(`Sample size must be at least ${entries.length * floor}`);
  const result = new Map(entries.map(([key]) => [key, floor]));
  let left = total - entries.length * floor;
  if (entries.reduce((n, [, size]) => n + size, 0) < total) throw new Error(`Sample ${total} exceeds available frame size`);
  while (left > 0) {
    const eligible = entries.filter(([key, size]) => result.get(key)! < size);
    const weightTotal = eligible.reduce((sum, [, size]) => sum + size, 0);
    if (!eligible.length || !weightTotal) throw new Error(`Sample ${total} exceeds available frame size`);
    const round = eligible.map(([key, size]) => ({ key, quota: left * size / weightTotal }));
    let allocated = 0;
    for (const { key, quota } of round) {
      const add = Math.min(entries.find(([k]) => k === key)![1] - result.get(key)!, Math.floor(quota));
      result.set(key, result.get(key)! + add); allocated += add;
    }
    left -= allocated;
    if (left === 0) break;
    const remainders = round.sort((a, b) => (b.quota % 1) - (a.quota % 1) || a.key.localeCompare(b.key));
    let extra = 0;
    for (const { key } of remainders) {
      if (!left) break;
      const capacity = entries.find(([k]) => k === key)![1] - result.get(key)!;
      if (capacity > 0) { result.set(key, result.get(key)! + 1); left -= 1; extra += 1; }
    }
    if (!allocated && !extra) throw new Error(`Could not allocate remaining ${left} sample slots`);
  }
  return result;
}

export function drawSample(frame: District[], seed: string, primarySize = 1000, reserveSize = 300): SampledDistrict[] {
  const strata = new Map<string, District[]>();
  for (const district of frame) strata.set(district.stratum, [...(strata.get(district.stratum) ?? []), district]);
  const counts = new Map([...strata].map(([key, rows]) => [key, rows.length]));
  const primary = allocate(counts, primarySize);
  const reserves = allocate(new Map([...counts].map(([key, n]) => [key, n - primary.get(key)!])), reserveSize, 0);
  const out: SampledDistrict[] = [];
  for (const [stratum, rows] of [...strata].sort(([a], [b]) => a.localeCompare(b))) {
    const nPrimary = primary.get(stratum)!;
    const shuffled = shuffle(rows.sort((a, b) => a.leaid.localeCompare(b.leaid)), randomFor(`${seed}:${stratum}`));
    const weight = rows.length / nPrimary;
    out.push(...shuffled.slice(0, nPrimary).map((d) => ({ ...d, weight, reserve: false })));
    out.push(...shuffled.slice(nPrimary, nPrimary + (reserves.get(stratum) ?? 0)).map((d) => ({ ...d, weight, reserve: true })));
  }
  return out.sort((a, b) => Number(a.reserve) - Number(b.reserve) || a.stratum.localeCompare(b.stratum) || a.leaid.localeCompare(b.leaid));
}
