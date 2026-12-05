import type { Metadata } from "next";
import Link from "next/link";
import { href, t } from "@/lib/ui/i18n";

export function generateMetadata(): Metadata {
  return { title: t("notFound.title") };
}

export default function NotFound() {
  return (
    <div className="max-w-2xl rule-top">
      <h1 className="display text-[2.2rem] leading-tight sm:text-[2.75rem]">{t("notFound.title")}</h1>
      <p className="mt-3 max-w-[50ch] text-lg">{t("notFound.body")}</p>
      <p className="mt-6">
        <Link
          href={href("/")}
          className="btn"
        >
          {t("notFound.home")}
        </Link>
      </p>
    </div>
  );
}
