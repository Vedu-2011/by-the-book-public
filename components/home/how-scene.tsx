"use client";
// "One finding you can check yourself": the pinned scroll scene (house style, round 2). The REAL finding from the
// home page (the school's page, the marked sentence, the law, the buttons) is on the right; four short steps are on
// the left. On a wide screen with motion allowed, the section pins and each step of scrolling brings in the next
// part. On phones, with reduced motion, or without JavaScript, every part shows at once, in order.
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReducedMotion, setupGsap } from "@/lib/motion/gsap";

interface HowSceneProps {
  title: string;
  steps: readonly string[];
  children: ReactNode;
}

/** How far to scroll (in screen heights) for each step while the scene is pinned. */
const SCROLL_PER_STEP = 0.55;

export function HowScene({ title, steps, children }: HowSceneProps) {
  const root = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion()) return;
    const gsap = setupGsap();
    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px) and (min-height: 700px)", () => {
      el.dataset.step = "0";
      // Transitions switch on one frame later, so the first dimming is not an animation nobody asked for.
      const frame = requestAnimationFrame(() => {
        el.dataset.ready = "";
      });
      const trigger = ScrollTrigger.create({
        trigger: el,
        start: "top top",
        end: () => `+=${window.innerHeight * SCROLL_PER_STEP * steps.length}`,
        pin: true,
        // The page column is a flex column, where ScrollTrigger turns pin spacing off by default; the content below
        // must wait until the scene is done, so it is on here.
        pinSpacing: true,
        anticipatePin: 1,
        onUpdate: (self) => {
          const step = Math.min(steps.length - 1, Math.floor(self.progress * steps.length));
          el.dataset.step = String(step);
          el.style.setProperty("--how-p", self.progress.toFixed(3));
        },
      });
      return () => {
        cancelAnimationFrame(frame);
        trigger.kill();
        delete el.dataset.step;
        delete el.dataset.ready;
        el.style.removeProperty("--how-p");
      };
    });
    return () => mm.revert();
  }, [steps.length]);

  return (
    <section
      ref={root}
      aria-labelledby="how-scene"
      className="how-scene py-14 lg:flex lg:min-h-screen lg:items-center lg:pt-20 lg:pb-4"
      data-testid="how-scene"
    >
      <div className="grid w-full gap-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div className="flex flex-col justify-center">
          <h2 id="how-scene" className="how-title hero-rest" style={{ color: "var(--ink)" }}>
            {title}
          </h2>
          <ol className="how-steps mt-8 flex flex-col gap-5">
            {steps.map((step, i) => (
              <li key={step} className="how-step flex items-baseline gap-4 font-semibold leading-snug">
                <span aria-hidden className="how-dot mt-2 inline-block size-2.5 shrink-0 rounded-full" />
                <span>
                  <span className="sr-only">{i + 1}. </span>
                  {step}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div>{children}</div>
      </div>
    </section>
  );
}
