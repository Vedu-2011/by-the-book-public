// /ask — "Ask your handbook": pick a school, ask a question in plain words, see the exact sentence + page + law.
// /ask?state=ca&school=<id> opens straight on one school's handbook.
import type { Metadata } from "next";
import { getLang, translator } from "@/lib/ui/i18n";
import { AskPage } from "./ask-page";

export function generateMetadata(): Metadata {
  const { t } = translator(getLang());
  return { title: t("ask.title"), description: t("ask.metaDescription") };
}

export default function EnglishAskPage({ searchParams }: PageProps<"/ask">) {
  return <AskPage searchParams={searchParams} lang="en" />;
}
