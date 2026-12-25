// /privacy — what the site collects, why, where it goes and when it is deleted. Written from the code: the numbers of
// days come from the same constants the code uses, and tests/ui/privacy.test.ts fails if they stop matching.
import type { Metadata } from "next";
import { ASK_CACHE_SECONDS } from "@/lib/ask/store";
import { LIMIT_TTL_SECONDS } from "@/lib/ui/check";
import { formatDate, t, tList } from "@/lib/ui/i18n";
import { REPORT_KEEP_SECONDS } from "@/lib/ui/report";

/** Change this with any change to the text. */
const UPDATED = "2026-12-24";
const SECONDS_PER_DAY = 24 * 60 * 60;
/** Public, and already the site's place for questions and data errors (components/research-dataset.tsx). */
const CONTACT_URL = "https://github.com/Vedu-2011/by-the-book-public/issues";

const SECTIONS = ["visit", "check", "ask", "report", "limits", "device", "extension", "companies", "students", "remove"] as const;

const COMPANIES = [
  { id: "vercel", name: "Vercel", href: "https://vercel.com/legal/privacy-notice" },
  { id: "upstash", name: "Upstash", href: "https://upstash.com/trust/privacy.pdf" },
  { id: "anthropic", name: "Anthropic", href: "https://www.anthropic.com/legal/privacy" },
] as const;

export function generateMetadata(): Metadata {
  return { title: t("privacy.title"), description: t("meta.privacy") };
}

function fillDays(text: string): string {
  return text
    .replace("{cacheDays}", String(ASK_CACHE_SECONDS / SECONDS_PER_DAY))
    .replace("{reportDays}", String(REPORT_KEEP_SECONDS / SECONDS_PER_DAY))
    .replace("{limitDays}", String(LIMIT_TTL_SECONDS / SECONDS_PER_DAY));
}

function Companies() {
  return (
    <>
      <p>{t("privacy.sections.companies.intro")}</p>
      <ul className="flex list-disc flex-col gap-2 pl-5">
        {COMPANIES.map((company) => (
          <li key={company.id}>
            <a href={company.href} className="font-semibold text-ink underline">
              {company.name}
            </a>{" "}
            {t(`privacy.sections.companies.${company.id}`)}
          </li>
        ))}
      </ul>
    </>
  );
}

export default function PrivacyPage() {
  return (
    <article className="flex max-w-3xl flex-col gap-10">
      <header className="flex flex-col gap-4">
        <h1 className="display text-[2.4rem] leading-[1] sm:text-[3.4rem]">{t("privacy.title")}</h1>
        <p className="max-w-[60ch] text-[1.1rem] text-ink">{t("privacy.lead")}</p>
        <p className="max-w-[60ch] text-ink-soft">{t("privacy.updated", { date: formatDate(UPDATED) })}</p>
      </header>
      {SECTIONS.map((id) => (
        <section key={id} id={id} className="flex max-w-[68ch] scroll-mt-28 flex-col gap-3 text-ink">
          <h2 className="text-[1.25rem] font-bold">{t(`privacy.sections.${id}.title`)}</h2>
          {id === "companies" ? (
            <Companies />
          ) : (
            <ul className="flex list-disc flex-col gap-2 pl-5">
              {tList(`privacy.sections.${id}.points`).map((point) => (
                <li key={point}>{fillDays(point)}</li>
              ))}
            </ul>
          )}
          {id === "remove" && (
            <p>
              <a href={CONTACT_URL} className="font-semibold text-ink underline">
                {t("privacy.contact")}
              </a>
            </p>
          )}
        </section>
      ))}
    </article>
  );
}
