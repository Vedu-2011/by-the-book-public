// Minnesota and Oklahoma on the site (BOARD "MN OK on next"): their counts come from their own published files, the
// home headline adds every live state, their law text is the cited part of the official words, and their law cards
// get Spanish on /es. Every expected number here is read from public-data/live, never typed.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { RuleCard } from "@/lib/schema";
import { parseCsv } from "../../scripts/census-lib";
import { loadDraftCards, loadRule, loadRules } from "@/lib/ui/data";
import { lawCounts } from "@/lib/ui/laws";
import {
  censusCounts,
  checkNoteFor,
  citedParagraphs,
  isStateLive,
  loadStateCensus,
  loadStateIndex,
  loadStateLawText,
  loadStateResults,
  loadStateSchool,
  stateCheckNote,
  stateSummaries,
  totalHeadline,
} from "@/lib/ui/state-data";
import {
  chamberDistricts,
  findDistrict,
  isChamber,
  legislativePath,
  loadIlLegislative,
} from "@/lib/ui/il-legislative";
import { citedUrls, citesFolder, personEntry, proseText } from "@/lib/ui/source-refs";
import { cardState, OK_SCHOOL, schoolPath, stateOfSchoolId } from "@/lib/ui/states";

const LIVE = path.resolve(__dirname, "../../public-data/live");
const indexOf = (file: string) =>
  JSON.parse(readFileSync(path.join(LIVE, file), "utf8")) as {
    counts: { handbooksRead: number; handbooksWithConflict: number; handbooksFixed: number };
  };

describe("Minnesota and Oklahoma data", () => {
  it.each(["MN", "OK"] as const)("%s is live and its summary is its own index.json", (code) => {
    expect(isStateLive(code)).toBe(true);
    const index = indexOf(`states/${code.toLowerCase()}/index.json`);
    const summary = stateSummaries().find((s) => s.code === code);
    expect(summary?.live).toBe(true);
    expect(summary?.counts).toEqual({
      handbooksRead: index.counts.handbooksRead,
      handbooksWithConflict: index.counts.handbooksWithConflict,
      handbooksFixed: index.counts.handbooksFixed,
    });
  });

  it.each(["MN", "OK"] as const)("%s: the rules-table count equals its index's handbooks with a conflict", (code) => {
    const index = indexOf(`states/${code.toLowerCase()}/index.json`);
    const counts = lawCounts(loadStateResults(code), loadRules(), code);
    expect(counts).toHaveLength(1);
    expect(counts[0].handbooks).toBe(index.counts.handbooksWithConflict);
  });

  it("the headline adds the four states' index files", () => {
    const files = ["index.json", "states/il/index.json", "states/mn/index.json", "states/ok/index.json"].map(indexOf);
    const sum = (k: "handbooksRead" | "handbooksWithConflict") => files.reduce((n, f) => n + f.counts[k], 0);
    const total = totalHeadline(stateSummaries());
    expect(stateSummaries().map((s) => s.code)).toEqual(["CA", "IL", "MN", "OK"]);
    expect(total.handbooksRead).toBe(sum("handbooksRead"));
    expect(total.handbooksWithConflict).toBe(sum("handbooksWithConflict"));
  });

  it("an Oklahoma school id has its own shape and its page lives under /ok", () => {
    const id = loadStateResults("OK").find((r) => r.findings.length > 0)?.cds ?? "";
    expect(OK_SCHOOL.test(id)).toBe(true);
    expect(loadStateSchool("OK", id)?.state).toBe("OK");
    expect(schoolPath("OK", id)).toBe(`/ok/school/${id}`);
  });

  it("a bare 14-digit id still means California (Minnesota pages are only reached under /mn)", () => {
    const id = loadStateResults("MN")[0].cds;
    expect(stateOfSchoolId(id)).toBe("CA");
    expect(schoolPath("MN", id)).toBe(`/mn/school/${id}`);
  });

  it("the cards belong to their states", () => {
    expect(cardState({ jurisdiction: "MN" })).toBe("MN");
    expect(cardState({ jurisdiction: "OK" })).toBe("OK");
    expect(cardState({ jurisdiction: "TX" })).toBeNull();
  });
});

describe("law text", () => {
  it("Minnesota shows §121A.611(c) to (e), with (c)'s three cases, and nothing after (e)", () => {
    const text = loadStateLawText(loadRule("mn-recess") as RuleCard) ?? "";
    expect(text.startsWith("(c) A school district or charter school must not use recess detention unless:")).toBe(true);
    expect(text).toContain("(3) for students receiving special education services");
    expect(text).toContain("(d) A school district or charter school must not withhold recess");
    expect(text).toContain("within 24 hours of using recess detention.");
    expect(text).not.toContain("(f)");
    expect(text).not.toContain("(a)");
  });

  it("Oklahoma shows SB 1481's own sentence from docs/states/candidates.md", () => {
    expect(loadStateLawText(loadRule("ok-recess") as RuleCard)).toBe(
      "No student shall be prohibited from participating in recess as a form of discipline.",
    );
  });

  it("a citation without a range keeps every paragraph", () => {
    expect(citedParagraphs(["(a) one", "(b) two"], "105 ILCS 5/27-715(e)")).toEqual(["(a) one", "(b) two"]);
    expect(citedParagraphs(["(a) one", "(b) two", "(1) x", "(c) three"], "§1(b)-(b)")).toEqual(["(b) two", "(1) x"]);
  });
});

describe("card Spanish", () => {
  // ui-5 step 5: the cards carry their own Spanish now ("card spanish in cards"), so the site no longer reads
  // lib/ui/card-es.json. The file stays as the record of the text; the cards must hold exactly that text.
  it.each(["mn-recess", "ok-recess"])("%s's own Spanish is the text from lib/ui/card-es.json", (id) => {
    const record = JSON.parse(readFileSync(path.resolve(__dirname, "../../lib/ui/card-es.json"), "utf8"))[id];
    const card = loadRule(id) as RuleCard;
    expect(card.titleEs).toBe(record.title);
    expect(card.plain.es).toBe(record.plain);
    expect(card.whatToDo.es).toBe(record.whatToDo);
  });

  it.each(["mn-recess", "ok-recess"])("%s has Spanish title, summary and next step", (id) => {
    const card = loadRule(id) as RuleCard;
    expect(card.titleEs?.length).toBeGreaterThan(10);
    expect(card.plain.es?.length).toBeGreaterThan(10);
    expect(card.whatToDo.es?.length).toBeGreaterThan(10);
  });
});

describe("how a state's clear matches were checked (ui-5)", () => {
  it.each(["MN", "OK"] as const)("%s says both blind readers confirmed its clear matches, not 'maybes'", (code) => {
    expect(loadStateIndex(code)?.benchmarked).toBe(false);
    const note = stateCheckNote(code);
    expect(note).toContain("two separate AI readers");
    expect(note).toContain(code === "MN" ? "Few findings in Minnesota" : "Few findings in Oklahoma");
    expect(note).not.toContain("maybe");
  });

  it("a benchmarked state has no line; a state with no two-readers findings keeps the maybes line", () => {
    expect(checkNoteFor(true, true, [], "Minnesota")).toBeNull();
    expect(checkNoteFor(false, false, [{ note: null }], "Minnesota")).toContain("maybes");
    // A census that confirmed every clear match leaves no demotion note; the census field alone keeps the right words.
    expect(checkNoteFor(false, true, [{ note: null }], "Minnesota")).toContain("two separate AI readers");
  });

  it("every card's state has a full name in English and Spanish (no NJ/TN/WV in the rules table)", () => {
    const codes = new Set(
      [...loadRules(), ...loadDraftCards()].map((c) => (c as { jurisdiction?: string }).jurisdiction ?? "CA"),
    );
    for (const lang of ["en", "es"] as const) {
      const states = JSON.parse(readFileSync(path.resolve(__dirname, `../../messages/${lang}.json`), "utf8")).states;
      for (const code of codes) expect(states[code], `${lang} states.${code}`).toMatch(/^[A-Z][a-z]+( [A-Z][a-z]+)?$/);
    }
  });
});

describe("/judges advocate quote (ui-5)", () => {
  it("is word for word the quote and credit in docs/DEVPOST-arbiter.md, the same English words in Spanish", () => {
    const doc = readFileSync(path.resolve(__dirname, "../../docs/DEVPOST-arbiter.md"), "utf8");
    // Since job btbx1 010 the write-up quotes her inside "What experts told me, and what I changed", credit on its own line.
    const quote = doc.match(/^> “(This seems like a helpful tool for Illinois families\..*)”$/m)?.[1];
    const credit = doc.match(/^> — (Cassie Creswell, executive director,.*)$/m)?.[1];
    const msgs = (lang: string) => JSON.parse(readFileSync(path.resolve(__dirname, `../../messages/${lang}.json`), "utf8")).judges;
    expect(quote).toBeTruthy();
    expect(msgs("en").advocateQuote).toBe(quote);
    expect(msgs("es").advocateQuote).toBe(quote);
    expect(msgs("en").experts.creswellCredit).toBe(credit);
    expect(JSON.stringify([msgs("en"), msgs("es")])).not.toMatch(/@|\(\d{3}\)|\d{3}-\d{4}/);
  });
});

describe("result caches are build-only (ui-5 review)", () => {
  it("a running server reads results fresh each time; a build reads them once", () => {
    const before = process.env.NEXT_PHASE;
    try {
      delete process.env.NEXT_PHASE;
      expect(loadStateResults("OK")).not.toBe(loadStateResults("OK"));
      process.env.NEXT_PHASE = "phase-production-build";
      expect(loadStateResults("OK")).toBe(loadStateResults("OK"));
    } finally {
      if (before === undefined) delete process.env.NEXT_PHASE;
      else process.env.NEXT_PHASE = before;
    }
  });
});

describe("the two-readers line is backed by the census files (ui-5 review)", () => {
  // bench/census/<x>/: to-label.csv (the blind set) + labels-claude.csv and labels-codex.csv (the two readers). The line
  // on /mn and /ok says every clear match's quoted passage went to both readers and stayed clear only if both said
  // "conflict". So every clear finding the site shows must sit in a row both readers labeled "conflict", same page.
  const csvRows = (file: string): Record<string, string>[] => parseCsv(readFileSync(file, "utf8"));
  it.each(["MN", "OK"] as const)("%s: every clear finding is a passage both blind readers called a conflict", (code) => {
    const dir = path.resolve(__dirname, `../../bench/census/${code.toLowerCase()}`);
    const answers = (who: string) => new Map(csvRows(path.join(dir, `labels-${who}.csv`)).map((r) => [r.id, r.answer]));
    const [claude, codex] = [answers("claude"), answers("codex")];
    const confirmed = csvRows(path.join(dir, "to-label.csv")).filter(
      (r) => claude.get(r.id) === "conflict" && codex.get(r.id) === "conflict",
    );
    const clear = loadStateResults(code).flatMap((r) => r.findings.filter((f) => f.level === "clear"));
    expect(clear.length).toBeGreaterThan(0);
    // Same handbook file, same page, and the published quote is inside the passage the readers saw.
    const unbacked = clear.filter(
      (f) =>
        !confirmed.some(
          (r) => r["handbook link"] === f.sourceUrl && Number(r.page) === f.page && r["passage text"].includes(f.quote),
        ),
    );
    expect(unbacked.map((f) => `${f.page}: ${f.quote}`)).toEqual([]);
  });
});

describe("census.json is trusted only for today's snapshot (ui-5 review)", () => {
  const roots: string[] = [];
  const write = (census: unknown) => {
    const root = mkdtempSync(path.join(tmpdir(), "btb-census-"));
    roots.push(root);
    const dir = path.join(root, "live", "states", "mn");
    mkdirSync(dir, { recursive: true });
    cpSync(path.join(LIVE, "states", "mn", "index.json"), path.join(dir, "index.json"));
    if (census !== undefined) writeFileSync(path.join(dir, "census.json"), JSON.stringify(census));
    process.env.BTB_PUBLIC_DATA = root;
  };
  const indexAt = () => indexOf("states/mn/index.json") as unknown as { generatedAt: string };
  afterEach(() => {
    delete process.env.BTB_PUBLIC_DATA;
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  });

  it("rejects a missing, empty, undated or older file", () => {
    const at = Date.parse(indexAt().generatedAt);
    for (const census of [undefined, {}, { confirmed: 14 }, { generatedAt: new Date(at - 60_000).toISOString() }]) {
      write(census);
      expect(loadStateCensus("MN"), JSON.stringify(census)).toBeNull();
    }
  });

  it("accepts a file built no earlier than the state's index", () => {
    write({ generatedAt: indexAt().generatedAt, confirmed: 14 });
    expect(loadStateCensus("MN")).toMatchObject({ confirmed: 14 });
  });
});

describe("Illinois by state legislative district (ui-5 step 4)", () => {
  const roots: string[] = [];
  const cwd = process.cwd();
  afterEach(() => {
    process.chdir(cwd);
    delete process.env.BTB_PUBLIC_DATA;
    delete process.env.BTB_ENGINE_DIR;
    for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
  });
  const il = () => JSON.parse(readFileSync(path.join(LIVE, "states/il/index.json"), "utf8")).counts;
  const district = (n: string, read: number, conflict: number, ids: string[]) => ({
    district: n,
    geoid: `17${n}`,
    name: `State House District ${Number(n)}`,
    schools: ids.length,
    handbooksRead: read,
    handbooksThatAppearToConflict: conflict,
    schoolIds: ids,
  });
  // A temp repo root: its own public-data (Illinois index + legislative.json) and docs/SOURCES.md, the real engine cards.
  const LINKS = "https://example.org/house.zip https://example.org/senate.zip https://example.org/schools";
  const ids = (JSON.parse(readFileSync(path.join(LIVE, "states/il/schools.json"), "utf8")) as { cds: string }[])
    .slice(0, 3)
    .map((school) => school.cds);
  const indexAt = () => JSON.parse(readFileSync(path.join(LIVE, "states/il/index.json"), "utf8")).generatedAt;
  const allIds = () =>
    (JSON.parse(readFileSync(path.join(LIVE, "states/il/schools.json"), "utf8")) as { cds: string }[]).map((x) => x.cds);
  const write = (counts: { read: number; conflict: number }, sources = LINKS, indexGeneratedAt = indexAt()) => {
    const root = mkdtempSync(path.join(tmpdir(), "btb-legislative-"));
    roots.push(root);
    mkdirSync(path.join(root, "docs"));
    writeFileSync(path.join(root, "docs", "SOURCES.md"), sources);
    process.env.BTB_ENGINE_DIR = path.join(cwd, "engine");
    const dir = path.join(root, "public-data", "live", "states", "il");
    mkdirSync(dir, { recursive: true });
    cpSync(path.join(LIVE, "states", "il", "index.json"), path.join(dir, "index.json"));
    cpSync(path.join(LIVE, "states", "il", "schools.json"), path.join(dir, "schools.json"));
    writeFileSync(
      path.join(dir, "legislative.json"),
      JSON.stringify({
        generatedAt: "2026-12-01T00:00:00.000Z",
        indexGeneratedAt,
        sources: {
          schools: { name: "Schools", url: "https://example.org/schools" },
          tiger: {
            name: "TIGER",
            vintage: "2026",
            house: "https://example.org/house.zip",
            senate: "https://example.org/senate.zip",
          },
        },
        counts: {
          schoolsInIndex: allIds().length,
          placedInBothChambers: 3,
          notPlaced: allIds().length - 3,
          indexHandbooksRead: counts.read,
          indexHandbooksThatAppearToConflict: counts.conflict,
        },
        houseDistricts: [district("019", 1, 0, [ids[0]]), district("002", 2, 1, [ids[1], ids[2]])],
        senateDistricts: [district("001", 3, 1, ids.slice(0, 3))],
      }),
    );
    process.env.BTB_PUBLIC_DATA = path.join(root, "public-data");
    process.chdir(root);
  };

  it("uses the file only while its totals equal today's Illinois index", () => {
    write({ read: il().handbooksRead, conflict: il().handbooksWithConflict });
    const file = loadIlLegislative();
    expect(file).not.toBeNull();
    expect(chamberDistricts(file!, "house").map((d) => d.district)).toEqual(["002", "019"]);
    expect(findDistrict(file!, "house", "19")?.schools).toBe(1);
    expect(findDistrict(file!, "house", "19x")).toBeNull();
    // A school listed twice in one chamber makes the file unusable.
    const keep = ids[2];
    ids[2] = ids[1];
    write({ read: il().handbooksRead, conflict: il().handbooksWithConflict });
    expect(loadIlLegislative()).toBeNull();
    ids[2] = keep;
    // A district naming a school missing from schools.json makes the whole file unusable.
    ids[0] = "0000000000000";
    write({ read: il().handbooksRead, conflict: il().handbooksWithConflict });
    expect(loadIlLegislative()).toBeNull();
    ids[0] = (JSON.parse(readFileSync(path.join(LIVE, "states/il/schools.json"), "utf8")) as { cds: string }[])[0].cds;
    expect(legislativePath("house", "019")).toBe("/il/legislative/house/19");
    write({ read: il().handbooksRead + 1, conflict: il().handbooksWithConflict });
    expect(loadIlLegislative()).toBeNull();
    // Not shown until docs/SOURCES.md lists its exact dataset links, nor when built from another Illinois snapshot.
    write({ read: il().handbooksRead, conflict: il().handbooksWithConflict }, "https://example.org/house.zip only");
    expect(loadIlLegislative()).toBeNull();
    write({ read: il().handbooksRead, conflict: il().handbooksWithConflict }, LINKS, "2099-01-01T00:00:00.000Z");
    expect(loadIlLegislative()).toBeNull();
  });

  it("a source link counts only when listed whole", () => {
    const urls = citedUrls("See (https://a.org/MapServer/0/query). Also <https://b.org/x.zip>, https://c.org/y.");
    expect(urls.has("https://a.org/MapServer/0")).toBe(false);
    expect(urls.has("https://a.org/MapServer/0/query")).toBe(true);
    expect(urls.has("https://b.org/x.zip") && urls.has("https://c.org/y")).toBe(true);
    // A link's label is not a citation; its destination is.
    const relabeled = citedUrls("[https://old.org/a.zip](https://new.org/a.zip)");
    expect([relabeled.has("https://old.org/a.zip"), relabeled.has("https://new.org/a.zip")]).toEqual([false, true]);
  });

  it("is absent until Codex Tab 4's file is on next, so /il shows no section", () => {
    expect(isChamber("house") && isChamber("senate") && !isChamber("assembly")).toBe(true);
  });
});

describe("census numbers from census.json (ui-5 step 1)", () => {
  const results = [{ findings: [{ level: "clear" }, { level: "clear" }, { level: "possible" }] }];
  it("shows confirmed of checked only when they describe today's clear findings", () => {
    const census = { confirmedByBothReaders: 2, clearFindingsChecked: 3, publishedClearFindings: 2 };
    expect(censusCounts(census, results)).toEqual({ confirmed: 2, checked: 3 });
    expect(censusCounts({ ...census, publishedClearFindings: 5 }, results)).toBeNull();
    expect(censusCounts({ ...census, confirmedByBothReaders: 4 }, results)).toBeNull();
    // Confirmed counts passages, published counts school copies: never compared with each other.
    expect(censusCounts({ ...census, confirmedByBothReaders: 1 }, results)).toEqual({ confirmed: 1, checked: 3 });
    // A clear finding the school has since fixed is not counted, as in the producer.
    const withFixed = [{ findings: [...results[0].findings, { level: "clear", status: "fixed" }] }];
    expect(censusCounts(census, withFixed)).toEqual({ confirmed: 2, checked: 3 });
    expect(censusCounts({ ...census, clearFindingsChecked: "3" }, results)).toBeNull();
  });
});

const H = "People quoted (permission given by email)";

describe("the advocate quote is in docs/SOURCES.md (ui-5 step 3)", () => {
  it("SOURCES.md holds her exact words (line breaks aside), so /judges shows them", () => {
    const flat = (text: string) => text.replace(/\s+/g, " ");
    const sources = readFileSync(path.resolve(__dirname, "../../docs/SOURCES.md"), "utf8");
    const quote = JSON.parse(readFileSync(path.resolve(__dirname, "../../messages/en.json"), "utf8")).judges.advocateQuote;
    expect(flat(personEntry(sources, "Cassie Creswell", H) ?? "")).toContain(flat(quote));
  });

  it("counts only inside her own entry, never in a code example or another entry", () => {
    const q = "Exact words here.";
    const at = (body: string) => personEntry(`## ${H}\n${body}\n## Next`, "Cassie Creswell", H);
    expect(at(`- **Cassie Creswell**, director.\n  She said:\n  "${q}"\n- **Other Person**, x.`)).toContain(q);
    expect(at(`- **Other Person**, x.\n  "${q}"`)).toBeNull();
    expect(at("````\n```\n- **Cassie Creswell**, x.\n  \"" + q + "\"\n````")).toBeNull();
    expect(at(`- **Cassie Creswell**, x.\n\n"${q}"`)).not.toContain(q);
    // Moved out of the permission section (say, permission withdrawn): it no longer counts.
    const moved = `## ${H}\n- **Other Person**, x.\n## Former quotes\n- **Cassie Creswell**, x.\n  "${q}"`;
    expect(personEntry(moved, "Cassie Creswell", H)).toBeNull();
    // Words left only in inline code or a link title are not her listed words.
    expect(at(`- **Cassie Creswell**, x. \`${q}\``)).not.toContain(q);
    expect(at(`- **Cassie Creswell**, x. [y](https://a.gov/ "${q}")`)).not.toContain(q);
    // Link words are what readers see: "would [not](…) be helpful" is not "would be helpful".
    expect(at(`- **Cassie Creswell**, x. "would [not](https://a.org/) be helpful"`)).not.toContain('"would be helpful"');
    expect(at(`- **Cassie Creswell**, x. "[${q}](https://a.org/)"`)).toContain(q);
    const flat = (x: string) => x.replace(/\s+/g, " ");
    expect(flat(at("- **Cassie Creswell**, x. \"would `not` be helpful\"") ?? "")).not.toContain("would be helpful");
    // Brackets with no definition stay as the words readers see.
    expect(flat(at('- **Cassie Creswell**, x. "would [be][not be] helpful"') ?? "")).not.toContain("would be helpful");
    expect(at(`- **Cassie Creswell**, x. <span title="${q}">y</span>`)).not.toContain(q);
    expect(flat(at('- **Cassie Creswell**, x. "would <code>not</code> be helpful"') ?? "")).not.toContain("would be helpful");
    const cdata = `<![CDATA[\n## ${H}\n- **Cassie Creswell**, x.\n  "${q}"\n]]>`;
    expect(personEntry(cdata, "Cassie Creswell", H)).toBeNull();
    const hidden = `<div hidden>\n## ${H}\n- **Cassie Creswell**, x.\n  "${q}"\n</div>`;
    expect(personEntry(hidden, "Cassie Creswell", H)).toBeNull();
    expect(at(`- **Cassie Creswell**, x. ![${q}](https://a.org/i.png)`)).not.toContain(q);
    const refImage = `## ${H}\n- **Cassie Creswell**, x. ![${q}][i]\n\n[i]: https://a.org/i.png\n## Next`;
    expect(personEntry(refImage, "Cassie Creswell", H)).not.toContain(q);
    // A sibling bullet indented one space is the next person's entry, not hers.
    const sibling = `## ${H}\n- **Cassie Creswell**, x.\n - **Other Person**, y.\n  "${q}"`;
    expect(personEntry(sibling, "Cassie Creswell", H)).not.toContain(q);
    // The section ends at any heading form: indented, setext, or a break.
    for (const end of ["  ## Former quotes", "Former quotes\n=====", "---", "- - -", "* * *", "_ _ _"]) {
      const doc = `## ${H}\n- **Other Person**, x.\n\n${end}\n- **Cassie Creswell**, x.\n  "${q}"`;
      expect(personEntry(doc, "Cassie Creswell", H)).toBeNull();
    }
  });
});

describe("citedUrls: exact link destinations; fences by CommonMark rules", () => {
  it("keeps a period inside a link destination, drops it after a bare URL", () => {
    expect(citedUrls("[x](https://a.gov/f.zip.)").has("https://a.gov/f.zip")).toBe(false);
    expect(citedUrls("See https://a.gov/f.zip.").has("https://a.gov/f.zip")).toBe(true);
  });
  it("a shorter fence line inside a longer fence does not close it", () => {
    const doc = "````md\n```\n[x](https://a.gov/f.zip)\n````\nafter";
    expect(citedUrls(doc).has("https://a.gov/f.zip")).toBe(false);
    expect(proseText(doc)).toContain("after");
  });
  it("indented code, blockquoted fences and inline code are examples", () => {
    expect(citedUrls("text\n\n    [x](https://a.gov/f.zip)\n\nafter").has("https://a.gov/f.zip")).toBe(false);
    expect(citedUrls("> ```\n> [x](https://a.gov/f.zip)\n> ```").has("https://a.gov/f.zip")).toBe(false);
    expect(citedUrls("`[x](https://a.gov/f.zip)`").has("https://a.gov/f.zip")).toBe(false);
    // A line indented 4+ spaces never cites, even where Markdown would read it as a continuation: when in doubt, no.
    expect(citedUrls("- note:\n    https://a.gov/f.zip").has("https://a.gov/f.zip")).toBe(false);
  });
  it("a \"<!--\" in inline code hides nothing", () => {
    expect(citedUrls("Write `<!--` to hide.\n[x](https://a.gov/f.zip)").has("https://a.gov/f.zip")).toBe(true);
  });
  it("indented code after a heading, and a fence on a list marker, are examples", () => {
    expect(citedUrls("## Data\n    https://a.gov/d.zip\nafter").has("https://a.gov/d.zip")).toBe(false);
    const listed = "- ```\n  https://a.gov/d.zip\n  ```\n- https://b.gov/";
    expect(citedUrls(listed).has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls(listed).has("https://b.gov/")).toBe(true);
  });
  it("a reference definition wrapped over two lines is read as one", () => {
    expect(citesFolder("See [census][mn].\n\n[mn]:\n  ../bench/census/mn/", "bench/census/mn")).toBe(true);
    expect(citedUrls('[x]: https://b.gov/\n  "title https://a.gov/d.zip"').has("https://a.gov/d.zip")).toBe(false);
  });
  it("a fence in a nested list closes at its own indent; a quote inside a list item is an example", () => {
    const nested = "- a\n  - b\n    ```\n    https://a.gov/d.zip\n    ```\n- https://b.gov/";
    expect(citedUrls(nested).has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls(nested).has("https://b.gov/")).toBe(true);
    expect(citedUrls("- > Example: https://a.gov/d.zip").has("https://a.gov/d.zip")).toBe(false);
  });
  it("a fence after a list marker doesn't close a fence; a space-then-tab line is indented code", () => {
    expect(citedUrls("```\n- ```\nhttps://a.gov/d.zip\n```").has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls("text\n\n \thttps://a.gov/d.zip").has("https://a.gov/d.zip")).toBe(false);
  });
  it("a definition-looking line inside a paragraph defines nothing", () => {
    const doc = "Census for [state].\n[state]: ../bench/census/mn/\n\n[state]: ../bench/census/ok/";
    expect(citesFolder(doc, "bench/census/mn")).toBe(false);
    expect(citesFolder(doc, "bench/census/ok")).toBe(true);
    const defs = "See [a] and [b].\n\n[a]: https://a.gov/\n[b]: https://b.gov/";
    expect([...citedUrls(defs)].sort()).toEqual(["https://a.gov/", "https://b.gov/"]);
  });
  it("a tab-indented fence line never closes a fence", () => {
    expect(citedUrls("- a\n  ```\n\t\t```\n  https://a.gov/d.zip\n  ```").has("https://a.gov/d.zip")).toBe(false);
  });
  it("a definition title with escaped quotes, wrapped, is all title", () => {
    const doc = 'See [x].\n\n[x]: https://b.gov/ "a \\" b\nhttps://a.gov/d.zip"';
    expect(citedUrls(doc).has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls(doc).has("https://b.gov/")).toBe(true);
  });
  it("a plain path is resolved before its folder is checked", () => {
    expect(citesFolder("bench/census/mn/../ok/to-label.csv", "bench/census/mn")).toBe(false);
    expect(citesFolder("bench/census/mn/../ok/to-label.csv", "bench/census/ok")).toBe(true);
  });
  it("raw HTML code blocks and attributes never cite", () => {
    expect(citedUrls("<pre>\nhttps://a.gov/d.zip\n</pre>\nhttps://b.gov/").has("https://a.gov/d.zip")).toBe(false);
    // An HTML block runs to the next blank line (stricter than Markdown's </pre> end: when in doubt, it doesn't cite).
    expect(citedUrls("<pre>\nhttps://a.gov/d.zip\n</pre>\n\nhttps://b.gov/").has("https://b.gov/")).toBe(true);
    expect(citedUrls('<span title="https://a.gov/d.zip">x</span>').has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls('<span title="Old > https://a.gov/d.zip">x</span>').has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls("See <https://a.gov/d.zip>.").has("https://a.gov/d.zip")).toBe(true);
  });
  it("a path inside a web address is not a repo path", () => {
    expect(citesFolder("<https://example.org/download?path=bench/census/mn>", "bench/census/mn")).toBe(false);
    expect(citesFolder("https://example.org/bench/census/mn", "bench/census/mn")).toBe(false);
  });
  it("an unindented fence after a list's fence opens a new example", () => {
    const doc = "- a\n  ```\n  x\n```\nhttps://a.gov/d.zip\n```\nhttps://b.gov/";
    expect(citedUrls(doc).has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls(doc).has("https://b.gov/")).toBe(true);
  });
  it("an autolink keeps its exact destination", () => {
    expect(citedUrls("<https://a.gov/d.zip.>").has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls("<https://a.gov/d.zip.>").has("https://a.gov/d.zip.")).toBe(true);
  });
  it("a relative link's query and fragment are not part of its path", () => {
    expect(citesFolder("[mn](../bench/census/mn?view=tree)", "bench/census/mn")).toBe(true);
    expect(citesFolder("[x](../other?p=../../bench/census/mn)", "bench/census/mn")).toBe(false);
  });
  it("an unused definition after a setext heading or a break never cites", () => {
    expect(citedUrls("Data\n====\n[old]: https://a.gov/d.zip").has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls("---\n[old]: https://a.gov/d.zip").has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls("Text\n[old]: https://a.gov/d.zip").has("https://a.gov/d.zip")).toBe(false);
  });
  it("an image is not a citation", () => {
    expect(citedUrls("![map](https://a.gov/d.zip)").has("https://a.gov/d.zip")).toBe(false);
  });
  it("a reference image is not a citation", () => {
    expect(citedUrls("![map][d]\n\n[d]: https://a.gov/d.zip").has("https://a.gov/d.zip")).toBe(false);
  });
  it("a comment opened on a dropped indented line still hides what follows", () => {
    const doc = "- item\n    <!--\n  [x](https://a.gov/d.zip)\n  -->\n- https://b.gov/";
    expect(citedUrls(doc).has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls(doc).has("https://b.gov/")).toBe(true);
  });
  it("a bare URL keeps nested balanced parentheses; an unbalanced ) at the end goes", () => {
    const links = citedUrls("See https://a.org/data.zip(draft(2026)).");
    expect(links.has("https://a.org/data.zip")).toBe(false);
    expect(links.has("https://a.org/data.zip(draft(2026))")).toBe(true);
    expect(citedUrls("(see https://a.org/x.zip)").has("https://a.org/x.zip")).toBe(true);
  });
  it("Windows line endings read the same", () => {
    const doc = "~~~markdown\r\nhttps://a.gov/d.zip\r\n~~~\r\nhttps://b.gov/\r\n";
    expect(citedUrls(doc).has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls(doc).has("https://b.gov/")).toBe(true);
  });
  it("a blockquote's unprefixed continuation lines are part of it", () => {
    const doc = "> Old dataset (example only):\nhttps://a.gov/d.zip\n\nhttps://b.gov/";
    expect(citedUrls(doc).has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls(doc).has("https://b.gov/")).toBe(true);
  });
  it("an escaped quote in a wrapped title is part of the title", () => {
    const doc = '[x](https://b.gov/ "say \\"hi\\"\nhttps://a.gov/d.zip")';
    expect(citedUrls(doc).has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls(doc).has("https://b.gov/")).toBe(true);
    expect(citedUrls('[x](https://b.gov/ "open\nhttps://a.gov/d.zip\n\nhttps://c.gov/').has("https://a.gov/d.zip")).toBe(false);
  });
  it("a URL inside a label with nested brackets is not cited", () => {
    const links = citedUrls("[About [districts] https://a.gov/d.zip](https://b.gov/)");
    expect(links.has("https://a.gov/d.zip")).toBe(false);
    expect(links.has("https://b.gov/")).toBe(true);
    expect(citedUrls("[About [d] https://a.gov/d.zip][ref]\n\n[ref]: https://b.gov/").has("https://a.gov/d.zip")).toBe(false);
  });
  it("a \")\" inside a quoted title doesn't end the link early", () => {
    const links = citedUrls('[x](https://b.gov/ "see (https://a.gov/d.zip) here")');
    expect(links.has("https://a.gov/d.zip")).toBe(false);
    expect(links.has("https://b.gov/")).toBe(true);
  });
  it("a bare URL keeps balanced parentheses", () => {
    expect(citedUrls("See https://a.gov/d.zip(draft).").has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls("See https://a.gov/d.zip(draft).").has("https://a.gov/d.zip(draft)")).toBe(true);
  });
  it("inline code wrapping across lines is an example; a fence opened at 3 spaces isn't closed at 4", () => {
    expect(citedUrls("Use `x\nhttps://a.gov/d.zip\ny` here.").has("https://a.gov/d.zip")).toBe(false);
    expect(citedUrls("   ```\n    ```\nhttps://a.gov/d.zip\n").has("https://a.gov/d.zip")).toBe(false);
  });
  it("a destination keeps nested parentheses; a shorter URL is not cited by it", () => {
    const links = citedUrls("[d](https://a.org/file(extra(nested)))");
    expect(links.has("https://a.org/file(extra(nested))")).toBe(true);
    expect(links.has("https://a.org/file")).toBe(false);
    expect(citedUrls('[d](https://a.org/x "a (title)") more').has("https://a.org/x")).toBe(true);
  });
  it("a backtick line indented 4 deeper than its fence does not close it", () => {
    expect(citedUrls("```\n    ```\n[x](https://a.gov/f.zip)\n```").has("https://a.gov/f.zip")).toBe(false);
  });
  it("a destination keeps balanced parentheses", () => {
    expect(citedUrls("[x](https://a.gov/fact-sheet-(2026).zip)").has("https://a.gov/fact-sheet-(2026).zip")).toBe(true);
  });
  it("a fence nested under a list item is still an example", () => {
    expect(citedUrls("- data:\n  ```\n  [x](https://a.gov/f.zip)\n  ```\n- after").has("https://a.gov/f.zip")).toBe(false);
  });
  it("a \"<!--\" shown inside a code example hides nothing after it", () => {
    expect(citedUrls("```html\n<!-- example\n```\n[x](https://a.gov/f.zip)").has("https://a.gov/f.zip")).toBe(true);
  });
  it("a real comment still hides what is inside it, across lines", () => {
    expect(citedUrls("<!-- old\n[x](https://a.gov/f.zip)\n-->\nhttps://b.gov/").has("https://a.gov/f.zip")).toBe(false);
    expect(citedUrls("<!-- old\n[x](https://a.gov/f.zip)\n-->\nhttps://b.gov/").has("https://b.gov/")).toBe(true);
  });
  it("an unclosed fence hides the rest; a fence closes on its own character only", () => {
    expect(citedUrls("```\nhttps://a.gov/f.zip").size).toBe(0);
    expect(citedUrls("~~~\n```\nhttps://a.gov/f.zip\n~~~\nhttps://b.gov/").has("https://a.gov/f.zip")).toBe(false);
    expect(citedUrls("~~~\n```\nhttps://a.gov/f.zip\n~~~\nhttps://b.gov/").has("https://b.gov/")).toBe(true);
  });
});

describe("citesFolder: a statistic's source must be cited by its real path", () => {
  const F = "bench/census/mn";
  it.each([
    ["plain path", "Files: bench/census/mn.", true],
    ["a file in it", "`bench/census/mn/labels-claude.csv`", true],
    ["link by destination", "[labels](../bench/census/mn/labels-claude.csv)", true],
    ["link labeled mn, pointing at ok", "[bench/census/mn](../bench/census/ok/x.csv)", false],
    ["another folder", "bench/census/mn-archive and bench/census/mn.old/x and archive/bench/census/mn", false],
    ["angle-bracket link", "[labels](<../bench/census/mn/labels claude.csv>)", true],
    ["reference link", "[labels][mn]\n\n[mn]: ../bench/census/mn/", true],
    ["only inside an HTML comment", "<!-- bench/census/mn [x](../bench/census/mn/) -->", false],
    ["an undecodable link elsewhere", "[budget](../docs/100%-coverage.md) and bench/census/mn", true],
    ["only in a fenced code block", "```\n[x](../bench/census/mn/) bench/census/mn\n```\nnothing here", false],
    ["after a fenced code block", "```\nexample\n```\nbench/census/mn", true],
    ["a definition no link uses", "[mn]: ../bench/census/mn/", false],
    ["first definition wins", "[labels][mn]\n\n[mn]: ../bench/census/ok/\n[mn]: ../bench/census/mn/", false],
    ["shortcut reference", "[mn]\n\n[mn]: ../bench/census/mn/", true],
    ["reference labeled mn, pointing at ok", "[bench/census/mn][x]\n\n[x]: ../bench/census/ok/", false],
  ])("%s", (_, doc, expected) => {
    expect(citesFolder(doc, F)).toBe(expected);
  });
});

