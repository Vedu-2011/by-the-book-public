// "What experts told me, and what I changed" on /judges (EN + ES). Same text as the Devpost write-ups; the source is
// _coord/by-the-book/EXPERT-SHOWCASE.md, and docs/FEEDBACK.md logs who said what and who may be named.
// Every quote is the person's exact English words (shown in English on both languages, marked lang="en"), and each one
// shows only when docs/SOURCES.md lists it in that person's own entry under the permission section.
// Two more experts said no to being named (or haven't said yes yet): they are described by role only, never named.
import type { ReactNode } from "react";
import { loadSourcesDoc } from "@/lib/ui/data";
import { personEntry } from "@/lib/ui/source-refs";
import { t } from "@/lib/ui/i18n";

export const EXPERTS_ANCHOR = "experts";
const PERMISSION_SECTION = "People quoted (permission given by email)";
const K = "judges.experts";

const flat = (text: string) => text.replace(/\s+/g, " ");

/** True when docs/SOURCES.md lists these exact words in this person's entry under the permission section. */
export function quoteListed(doc: string, name: string, quote: string): boolean {
  const entry = personEntry(doc, name, PERMISSION_SECTION);
  return entry !== null && flat(entry).includes(flat(quote));
}

/** "*word*" in a message becomes <em>word</em> (book titles and stressed words); the rest stays plain text. */
export function withEmphasis(text: string): ReactNode[] {
  return text.split(/(\*[^*]+\*)/).map((part, i) =>
    part.startsWith("*") && part.endsWith("*") && part.length > 2 ? <em key={i}>{part.slice(1, -1)}</em> : part,
  );
}

function Quote({ quote, credit }: { quote: string; credit?: string }) {
  const note = t(`${K}.quoteNote`);
  return (
    <figure className="rule-top mt-4 max-w-[70ch]">
      <blockquote lang="en" className="text-[1.1rem] leading-relaxed">
        “{quote}”
      </blockquote>
      {(credit || note) && (
        <figcaption className="mt-3 text-ink-soft">
          {credit && <span className="font-semibold text-ink">{credit}</span>}
          {credit && note && " "}
          {note}
        </figcaption>
      )}
    </figure>
  );
}

function Changed({ label, body }: { label: string; body: string }) {
  return (
    <p className="mt-4 max-w-[70ch]">
      <strong>{label}</strong> {body}
    </p>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-md bg-desk px-5 py-5 sm:px-8 sm:py-6">
      <h3 className="text-[1.2rem] leading-snug font-bold">{title}</h3>
      {children}
    </div>
  );
}

export function ExpertShowcase() {
  const doc = loadSourcesDoc() ?? "";
  const black = quoteListed(doc, "Derek Black", t(`${K}.blackQuote`)) && quoteListed(doc, "Derek Black", t(`${K}.blackWarnQuote`));
  const thompson = quoteListed(doc, "Hannah R. Thompson", t(`${K}.thompsonQuote`));
  const london = quoteListed(doc, "Rebecca London", t(`${K}.londonQuote`));
  const london2 = quoteListed(doc, "Rebecca London", t(`${K}.londonQuote2`));
  const rianda = quoteListed(doc, "Davrina Rianda", t(`${K}.riandaQuote`));
  const creswell = quoteListed(doc, "Cassie Creswell", t("judges.advocateQuote"));
  const changed = t(`${K}.changedLabel`);

  return (
    <section id={EXPERTS_ANCHOR} aria-labelledby="experts-title" data-testid="experts">
      <h2 id="experts-title" className="display text-[1.75rem] leading-tight sm:text-[2rem]">
        {t(`${K}.title`)}
      </h2>
      <p className="mt-3 max-w-[60ch] text-[1.15rem] leading-snug font-semibold">{t(`${K}.lead`)}</p>

      <div className="mt-6 flex flex-col gap-5">
        {black && (
          <Group title={t(`${K}.blackHead`)}>
            <p className="mt-3 max-w-[70ch]">{withEmphasis(t(`${K}.blackIntro`))}</p>
            <Quote quote={t(`${K}.blackQuote`)} />
            <p className="mt-4 max-w-[70ch]">
              {withEmphasis(t(`${K}.blackWarnBefore`))} <q lang="en">{t(`${K}.blackWarnQuote`)}</q>
              {t(`${K}.quoteNote`) && ` ${t(`${K}.quoteNote`)}`}
            </p>
            <Changed label={changed} body={t(`${K}.blackChanged`)} />
            <Changed label={t(`${K}.nextLabel`)} body={t(`${K}.blackNext`)} />
          </Group>
        )}

        {(thompson || london) && (
          <Group title={t(`${K}.ucHead`)}>
            {thompson && <Quote quote={t(`${K}.thompsonQuote`)} credit={t(`${K}.thompsonCredit`)} />}
            {london && <Quote quote={t(`${K}.londonQuote`)} credit={t(`${K}.londonCredit`)} />}
            {london2 && (
              <>
                <p className="mt-4 max-w-[70ch]">{t(`${K}.londonIntro`)}</p>
                <Quote quote={t(`${K}.londonQuote2`)} credit={t(`${K}.londonCredit`)} />
              </>
            )}
            <p className="mt-4 max-w-[70ch]">{t(`${K}.ucBody`)}</p>
            <Changed label={changed} body={t(`${K}.ucChanged`)} />
            {rianda && (
              <>
                <p className="mt-4 max-w-[70ch]">{t(`${K}.riandaIntro`)}</p>
                <Quote quote={t(`${K}.riandaQuote`)} credit={t(`${K}.riandaCredit`)} />
                {t(`${K}.riandaTranslation`) && <p className="mt-3 max-w-[70ch] text-ink-soft">{t(`${K}.riandaTranslation`)}</p>}
              </>
            )}
          </Group>
        )}

        {creswell && (
          <Group title={t(`${K}.ilHead`)}>
            <Quote quote={t("judges.advocateQuote")} credit={t(`${K}.creswellCredit`)} />
            <Changed label={changed} body={t(`${K}.ilChanged`)} />
          </Group>
        )}

        <Group title={t(`${K}.moreHead`)}>
          <p className="mt-3 max-w-[70ch]">{t(`${K}.moreBody`)}</p>
        </Group>
      </div>
    </section>
  );
}
