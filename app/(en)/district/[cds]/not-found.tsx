import type { Metadata } from "next";
import Link from "next/link";
import { href, t } from "@/lib/ui/i18n";

/** The tab title matches the heading, also when Next serves this page from its cache. */
export function generateMetadata(): Metadata {
  return { title: t("district.notFoundTitle") };
}

export default function DistrictNotFound() {
  return (
    <div className="max-w-2xl rule-top">
      <h1 className="display text-[2.2rem] leading-tight sm:text-[2.75rem]">{t("district.notFoundTitle")}</h1>
      <p className="mt-3 max-w-[50ch] text-lg">{t("district.notFoundBody")}</p>
      <p className="mt-6">
        <Link
          href={href("/")}
          className="btn"
        >
          {t("school.back")}
        </Link>
      </p>
    </div>
  );
}
