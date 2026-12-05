// The small "File: parenthandbook2018-19.pdf" line under a handbook whose title had to be rebuilt
// (see lib/ui/doc-title.ts), so the real file name is still there to match against the school's site.
import { handbookTitle, type TitleSource } from "@/lib/ui/doc-title";
import { getLang, translator, type Lang } from "@/lib/ui/i18n";

export function DocFile({
  doc,
  lang = getLang(),
  className = "",
}: {
  doc: TitleSource;
  lang?: Lang;
  className?: string;
}) {
  const { file } = handbookTitle(doc, lang);
  if (!file) return null;
  return (
    <span className={`block text-[0.88rem] break-all text-ink-soft ${className}`}>
      {translator(lang).t("docTitle.fileLabel")}: <span lang="en">{file}</span>
    </span>
  );
}
