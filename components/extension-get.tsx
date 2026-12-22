// "Get the Chrome extension": the zip served from public/, and the same 4 install steps as docs/EXTENSION.md.
import { t } from "@/lib/ui/i18n";

export const EXTENSION_ZIP = "/by-the-book-extension.zip";
export const EXTENSION_DOC = "https://github.com/Vedu-2011/by-the-book-public/blob/main/docs/EXTENSION.md";
const STEPS = ["step1", "step2", "step3", "step4"] as const;

export function ExtensionGet({ headingId = "extension" }: { headingId?: string }) {
  return (
    <section aria-labelledby={headingId} className="paper p-5 sm:p-7" data-testid="extension-get">
      <h2 id={headingId} className="display text-[1.6rem] leading-tight sm:text-[1.9rem]">
        {t("extension.title")}
      </h2>
      <p className="mt-2 max-w-[62ch]">{t("extension.body")}</p>
      <p className="mt-4">
        <a href={EXTENSION_ZIP} download className="btn" data-testid="extension-download">
          {t("extension.download")}
        </a>
      </p>
      <ol className="mt-4 flex max-w-[62ch] list-decimal flex-col gap-1.5 pl-6">
        {STEPS.map((step) => (
          <li key={step}>{t(`extension.${step}`)}</li>
        ))}
      </ol>
      <p className="mt-3 text-[0.95rem] text-ink-soft">
        {t("extension.limits")}{" "}
        <a href={EXTENSION_DOC} className="font-semibold text-ink underline">
          {t("extension.docLink")}
        </a>
      </p>
    </section>
  );
}
