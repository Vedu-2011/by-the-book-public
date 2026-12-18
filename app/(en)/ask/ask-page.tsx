// The /ask page body (shared by /ask and /es/ask).
import Link from "next/link";
import { Suspense } from "react";
import { isAskState, loadAskSchool } from "@/lib/ask/school";
import { translator, type Lang } from "@/lib/ui/i18n";
import { AskForm } from "./ask-form";
import { AskSchoolPicker } from "./ask-school-picker";

type Search = Promise<Record<string, string | string[] | undefined>>;

async function AskBody({ searchParams, lang }: { searchParams: Search; lang: Lang }) {
  const { t, href } = translator(lang);
  const sp = await searchParams;
  const state = typeof sp.state === "string" ? sp.state.toLowerCase() : "";
  const id = typeof sp.school === "string" ? sp.school : "";
  const school = isAskState(state) && id ? loadAskSchool(state, id) : null;
  if (!school) return <AskSchoolPicker lang={lang} />;
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <p className="text-[0.95rem] font-semibold text-ink-soft">{t("ask.asking")}</p>
        <p className="display text-[1.6rem] leading-tight sm:text-[2rem]">{school.name}</p>
        <p className="text-ink-soft">{school.district}</p>
        <p className="flex flex-wrap gap-x-6 gap-y-2 pt-1">
          <Link className="btn-quiet" href={href(school.path)}>
            {t("ask.schoolPage")} <span aria-hidden>→</span>
          </Link>
          <Link className="btn-quiet" href={href("/ask")}>
            {t("ask.otherSchool")}
          </Link>
        </p>
      </div>
      <AskForm lang={lang} state={school.ctx.state} school={school.ctx.schoolId} hasText={school.ctx.docs.length > 0} />
    </div>
  );
}

export function AskPage({ searchParams, lang }: { searchParams: Search; lang: Lang }) {
  const { t } = translator(lang);
  return (
    <article className="flex max-w-3xl flex-col gap-10">
      <header className="flex flex-col gap-4">
        <h1 className="display text-[2.4rem] leading-[1] sm:text-[3.4rem]">{t("ask.title")}</h1>
        <p className="max-w-[60ch] text-[1.1rem] text-ink">{t("ask.lead")}</p>
      </header>
      <Suspense fallback={null}>
        <AskBody searchParams={searchParams} lang={lang} />
      </Suspense>
      <section className="flex flex-col gap-3">
        <h2 className="text-[1.25rem] font-bold">{t("ask.howTitle")}</h2>
        <ol className="flex max-w-[68ch] list-decimal flex-col gap-2 pl-5 text-ink">
          <li>{t("ask.how1")}</li>
          <li>{t("ask.how2")}</li>
          <li>{t("ask.how3")}</li>
        </ol>
        <p className="text-ink-soft">{t("ask.notAdvice")}</p>
      </section>
    </article>
  );
}

