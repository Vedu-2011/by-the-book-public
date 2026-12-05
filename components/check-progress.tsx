// The calm step list while a check runs: real counts from the streamed stages ("Reading page 31 of 85"), no spinner.
// Screen readers hear each new step once (not every page count); the only motion is a soft pulse, and only when the
// visitor hasn't asked for reduced motion.
import { progressSteps, type ProgressSoFar } from "@/lib/ui/check-view";
import { useT } from "@/lib/ui/use-lang";

export function CheckProgress({ progress }: { progress: ProgressSoFar }) {
  const tr = useT();
  const { t } = tr;
  const steps = progressSteps(progress, tr);
  const now = steps.find((s) => s.state === "now");
  return (
    <section aria-labelledby="progress" className="rule-top max-w-2xl ">
      <h2 id="progress" className="display text-[1.5rem] leading-tight">
        {t("check.progressTitle")}
      </h2>
      <p className="sr-only" aria-live="polite">
        {now ? t("check.stageNow", { step: t(`check.stage.${now.stage}`) }) : ""}
      </p>
      <ol className="mt-4 flex flex-col gap-3">
        {steps.map((step, i) => (
          <li
            key={step.stage}
            className={`flex items-center gap-3 text-[1.05rem] ${step.state === "later" ? "text-ink-soft" : ""}`}
          >
            <span
              aria-hidden
              className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
                step.state === "done"
                  ? "bg-fixed text-paper"
                  : step.state === "now"
                    ? "bg-marker text-ink motion-safe:animate-pulse"
                    : "bg-chalk-deep"
              }`}
            >
              {step.state === "done" ? "✓" : i + 1}
            </span>
            <span className={`tnum ${step.state === "now" ? "font-bold" : ""}`}>
              {step.label}
              <span className="sr-only"> — {t(`check.state.${step.state}`)}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
