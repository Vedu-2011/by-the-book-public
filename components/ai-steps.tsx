// "How the AI works": the four steps from handbook to finding, and what the AI may not decide.
// The model name comes from the engine's own setting (engine/reader MODEL_PRICING), never typed here.
import { MODEL_PRICING } from "@/engine/reader";
import { modelName } from "@/lib/ui/model-name";
import { t } from "@/lib/ui/i18n";

const STEPS = ["step1", "step2", "step3", "step4"] as const;

export function AiSteps({ headingId = "ai-steps" }: { headingId?: string }) {
  const model = modelName(MODEL_PRICING.model);
  return (
    <section aria-labelledby={headingId} data-testid="ai-steps">
      <h2 id={headingId} className="display text-[1.75rem] leading-tight sm:text-[2rem]">
        {t("aiSteps.title")}
      </h2>
      <ol className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {STEPS.map((step, i) => (
          <li key={step} className="rule-top flex flex-col gap-2">
            <span aria-hidden className="display text-[2.25rem] leading-none tnum text-ink-soft">
              {i + 1}
            </span>
            <span className="text-[1.1rem] font-semibold leading-snug">{t(`aiSteps.${step}Title`, { model })}</span>
            <span className="text-ink-soft">{t(`aiSteps.${step}Body`, { model, id: MODEL_PRICING.model })}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 max-w-[70ch]">
        <span className="font-semibold">{t("aiSteps.mayNotTitle")}</span> {t("aiSteps.mayNotBody")}
      </p>
    </section>
  );
}
