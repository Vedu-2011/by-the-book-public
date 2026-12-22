import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CheckForm, CheckFormFromSearch } from "@/components/check-form";
import { HandbookPreview } from "@/components/handbook-preview";
import { ExtensionGet } from "@/components/extension-get";
import { pickProof } from "@/app/_lib/proof";
import { loadAllResults, loadRule, loadRules, loadSchool } from "@/lib/ui/data";
import { checkedLaws, pickExamples } from "@/lib/ui/check-view";
import { HOME_EXAMPLE_CDS } from "@/lib/ui/home-example";
import { href, t } from "@/lib/ui/i18n";
import { prefetchFor } from "@/lib/ui/prefetch";

export function generateMetadata(): Metadata {
  return { title: t("check.title"), description: t("meta.check") };
}

function Preview() {
  const proof = pickProof(loadAllResults(), HOME_EXAMPLE_CDS);
  const rule = proof && loadRule(proof.finding.ruleId);
  if (!proof || !rule) return null;
  return (
    <HandbookPreview
      caption={t("check.previewCaption")}
      pageLabel={t("school.page", { page: proof.finding.page })}
      quote={proof.finding.quote}
      lawLine={t("school.conflictLine", { cite: rule.law.cite })}
      compareLabel={t("school.compareLaw")}
    />
  );
}

export default function CheckPage() {
  // Real handbooks from the published data (clear / nothing found / maybe), and the laws the check looks for.
  const examples = pickExamples(loadAllResults(), loadSchool);
  const laws = checkedLaws(loadRules());
  return (
    <article className="flex flex-col gap-10">
      <div className="grid items-end gap-10 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <header className="max-w-3xl">
          <h1 className="display text-[2.6rem] leading-[1] sm:text-[4rem]">{t("check.title")}</h1>
          <p className="mt-4 max-w-[48ch] text-[1.35rem] leading-snug font-semibold">{t("check.intro")}</p>
          <p className="mt-2 text-ink-soft">
            {t("check.introMore")}{" "}
            <Link href={href("/method")} prefetch={prefetchFor("/method")} className="text-ink underline">
              {t("check.methodLink")}
            </Link>
          </p>
        </header>
        <Preview />
      </div>
      {/* Static HTML shows the empty form; the client swaps in one with ?url= filled in. */}
      <Suspense fallback={<CheckForm examples={examples} laws={laws} />}>
        <CheckFormFromSearch examples={examples} laws={laws} />
      </Suspense>
      <ExtensionGet />
    </article>
  );
}
