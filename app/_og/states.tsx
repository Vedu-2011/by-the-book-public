// Share images (Open Graph) for each state's own pages: California's /map, Illinois's /il and every Illinois school
// page, in English and Spanish. Same card as home and the California school pages (app/_og/card.tsx), and the same
// rule as the pages themselves: Illinois shows a count, a quote or its law only once its card is "on" (isIlLive);
// before that the image says "coming soon".
import { ogImage } from "@/app/_og/card";
import { pickProof } from "@/app/_lib/proof";
import { loadAllResults, loadHeadline, loadRule, loadRules } from "@/lib/ui/data";
import { displayTitle } from "@/lib/ui/doc-title";
import { translator, type Lang } from "@/lib/ui/i18n";
import { mergeRepeats, onLaws, shareFinding } from "@/lib/ui/laws";
import { schoolStatus } from "@/lib/ui/school-status";
import { isIlLive, loadIlIndex, loadIlResult, loadIlResults, loadIlSchool } from "@/lib/ui/state-data";

/** /map: California's own counts and its featured handbook sentence. */
export async function californiaImage(lang: Lang) {
  const { t, tCount } = translator(lang);
  const counts = loadHeadline();
  const proof = pickProof(loadAllResults());
  const rule = proof ? loadRule(proof.finding.ruleId) : null;
  return ogImage({
    kicker: t("states.CA"),
    headline: `${tCount("home.read", counts.handbooksRead)} ${tCount("home.conflict", counts.handbooksWithConflict)}`,
    quote: proof?.finding.quote,
    quoteSource: proof ? t("og.source", { page: proof.finding.page, title: displayTitle(proof.doc, lang) }) : undefined,
    footer: rule ? t("og.lawFooter", { cite: rule.law.cite }) : t("site.footer"),
  });
}

/** /il: Illinois's own counts and one real Illinois sentence once live; "coming soon" before. */
export async function illinoisImage(lang: Lang) {
  const { t, tCount } = translator(lang);
  const rule = isIlLive() ? onLaws(loadRules(), "IL")[0] : undefined;
  const index = rule ? loadIlIndex() : null;
  if (!rule || !index) {
    return ogImage({ kicker: t("states.IL"), headline: t("story.ilSoon"), footer: t("og.ilFooter") });
  }
  const proof = pickProof(loadIlResults(), "");
  return ogImage({
    kicker: t("states.IL"),
    headline: `${tCount("il.read", index.counts.handbooksRead)} ${tCount("il.conflict", index.counts.handbooksWithConflict)}`,
    quote: proof?.finding.quote,
    quoteSource: proof ? t("og.source", { page: proof.finding.page, title: displayTitle(proof.doc, lang) }) : undefined,
    footer: t("og.lawFooter", { cite: rule.law.cite }),
  });
}

/** An Illinois school page: like a California school's image, with Illinois law and "coming soon" until live. */
export async function illinoisSchoolImage(id: string, lang: Lang) {
  const { t } = translator(lang);
  const school = loadIlSchool(id);
  if (!school) return ogImage({ kicker: t("states.IL"), headline: t("site.tagline"), footer: t("og.ilFooter") });
  const kicker = `${school.district}, ${school.city}, ${t("states.IL")}`;
  const live = isIlLive();
  const result = live ? loadIlResult(id) : null;
  const status = schoolStatus(result);
  const finding = shareFinding(mergeRepeats(result?.findings ?? []).findings);
  const rule = finding ? onLaws(loadRules(), "IL").find((r) => r.id === finding.ruleId) : undefined;

  if (!live || !finding || !rule || (status !== "clear" && status !== "possible")) {
    const shown = live ? t(`status.${status}`) : t("laws.state.soon");
    return ogImage({ kicker, headline: school.name, footer: t("og.ilStatusFooter", { status: shown }) });
  }
  const doc = result?.docs.find((d) => d.id === finding.docId);
  return ogImage({
    kicker,
    headline: t(status === "clear" ? "og.schoolClear" : "og.schoolMaybe", { school: school.name }),
    quote: finding.quote,
    quoteSource: t("og.source", { page: finding.page, title: displayTitle(doc, lang) }),
    footer: t("og.lawFooter", { cite: rule.law.cite }),
  });
}
