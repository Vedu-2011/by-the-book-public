"use client";
// The one place GSAP and its plugins are set up (house style, round 2). GSAP and every plugin used here are free,
// including SplitText and CustomEase (license note in docs/DESIGN-DIRECTION.md "Round 2").
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

/** The house ease: slow out of the gate, a long soft landing (VEDHANTH-TASTE rule 3). */
export const PEN_EASE = "pen";
/** Things that arrive (cards, the search): fast start, long settle. */
export const OUT_EASE = "jg-out";

let registered = false;

/** Register the plugins once, on the client only. */
export function setupGsap(): typeof gsap {
  if (!registered && typeof window !== "undefined") {
    gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
    CustomEase.create(PEN_EASE, "0.65,0,0.35,1");
    // Round 5 (MOTION-SYSTEM.md): the strong ease-out for things that arrive.
    CustomEase.create(OUT_EASE, "0.23,1,0.32,1");
    registered = true;
  }
  return gsap;
}

/** True when the visitor asked the system for less motion. */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Words rise into place out of a mask, one after another. Returns the tween; the split is put
 * back to plain text when it ends, so the finished page has the same DOM as the server sent.
 */
export function revealWords(target: Element, vars: { delay?: number; stagger?: number; duration?: number } = {}) {
  setupGsap();
  const split = SplitText.create(target, { type: "words", mask: "words", aria: "none" });
  return gsap.from(split.words, {
    yPercent: 110,
    duration: vars.duration ?? 0.9,
    stagger: vars.stagger ?? 0.07,
    delay: vars.delay ?? 0,
    ease: PEN_EASE,
    onComplete: () => split.revert(),
  });
}

/**
 * Counts a number up from zero to the value the server already printed in `el` (so the page never shows a number
 * the data does not have). `format` turns the running value into the page's number style.
 */
export function countUp(el: HTMLElement, to: number, format: (n: number) => string, vars: { delay?: number; duration?: number } = {}) {
  setupGsap();
  // Keep the server's own text (read once, so a second run in React dev mode still ends on it).
  el.dataset.final ??= el.textContent ?? format(to);
  const final = el.dataset.final;
  const state = { v: 0 };
  el.textContent = format(0);
  return gsap.to(state, {
    v: to,
    duration: vars.duration ?? 1.3,
    delay: vars.delay ?? 0,
    ease: "power3.out",
    onUpdate: () => {
      el.textContent = format(Math.round(state.v));
    },
    onComplete: () => {
      el.textContent = final;
    },
  });
}
