"use client";
// The home hero's load motion. Job 050: there is no preloader any more and no JavaScript timeline. The headline words
// rise out of their masks, the red pen draws its stroke, the search slides in and the handbook page settles, all in
// CSS (app/home.css, "the load"), so it starts on the very first frame (moving by 0.1 s) and has landed by 1.4 s.
// This component only says when the hero has landed (INTRO_DONE_EVENT), so anything heavy can wait for it.
import { useLayoutEffect, type ReactNode } from "react";
import { prefersReducedMotion } from "@/lib/motion/gsap";

/** Fired on window once the hero has landed. `data-intro-done` on <html> says the same. */
export const INTRO_DONE_EVENT = "bh:intro-done";

/** When the CSS load motion has landed, in milliseconds (the last part ends at about 1.4 s). */
const HERO_SETTLED_MS = 1400;

/** Smallest width that gets the load motion (the same line as in app/home.css). */
const HERO_MIN_WIDTH = 768;

function markIntroDone() {
  document.documentElement.dataset.introDone = "1";
  window.dispatchEvent(new Event(INTRO_DONE_EVENT));
}

export function HeroMotion({ children }: { children: ReactNode }) {
  useLayoutEffect(() => {
    const html = document.documentElement;
    // A new visit to the home page (also without a reload) counts the load again.
    delete html.dataset.introDone;
    const wide = window.matchMedia(`(min-width: ${HERO_MIN_WIDTH}px)`).matches;
    if (prefersReducedMotion() || !wide) {
      markIntroDone();
      return;
    }
    // On a fresh load the CSS started at first paint, so only the part not yet played is left. After an in-app visit
    // (the page has been open a while) the hero has just mounted and plays in full.
    const since = performance.now();
    const left = since < HERO_SETTLED_MS * 4 ? Math.max(0, HERO_SETTLED_MS - since) : HERO_SETTLED_MS;
    const timer = window.setTimeout(markIntroDone, left);
    return () => window.clearTimeout(timer);
  }, []);

  return <>{children}</>;
}
