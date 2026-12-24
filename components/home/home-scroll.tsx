"use client";
// The home page's scroll motion (round 3, docs/DESIGN-CRITIQUE.md). Wide screens with motion allowed only:
//  1. Depth: the headline drifts up slower than the page as it leaves; the 3D sheet drifts faster.
//  2. Section titles rise out of a mask; rows slide up (clip and transform only, never opacity on text).
//  3. Hover: the main buttons lean toward the pointer (magnetic), the finding's page tilts a little.
// Everything is scrubbed by the scroll, so it always rests in a clean final state, and with reduced motion, on a
// phone, or without JavaScript nothing here runs: the page is already in its finished state.
import { useLayoutEffect } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { PEN_EASE, prefersReducedMotion, setupGsap } from "@/lib/motion/gsap";
import { backgroundWord, reelScene, scrubStatement } from "@/lib/motion/scenes";

/** How far a magnetic button may follow the pointer, as a share of the distance from its center. */
const MAGNET_PULL = 0.28;
/** The most the finding's page tilts on hover, in degrees. */
const TILT_MAX = 4;

export function HomeScroll() {
  useLayoutEffect(() => {
    if (prefersReducedMotion()) return;
    const gsap = setupGsap();
    const mm = gsap.matchMedia();

    mm.add("(min-width: 1024px) and (min-height: 700px)", () => {
      const splits: SplitText[] = [];

      // The hero drifts up a little slower than the page as it leaves (transform only, never opacity on text), and
      // the 3D sheet drifts a little faster, so the two separate in depth.
      const heroIn = document.querySelector<HTMLElement>(".bh-hero-in");
      const hero = document.querySelector<HTMLElement>(".bh-hero");
      if (heroIn && hero) {
        const claim = heroIn.querySelector<HTMLElement>(".bh-claim");
        const sheet = heroIn.querySelector<HTMLElement>(".bh-sig");
        const st = { trigger: hero, start: "top top", end: "bottom top", scrub: true };
        if (claim) gsap.to(claim, { yPercent: -14, ease: "none", scrollTrigger: st });
        if (sheet) gsap.to(sheet, { yPercent: -36, rotate: -4, ease: "none", scrollTrigger: { ...st } });
      }

      // (a) the statement fills in, (c) the real-findings row pins and slides, (d) the pale word drifts.
      scrubStatement(splits);
      const reel = document.querySelector<HTMLElement>("[data-reel]");
      const reelOff = reel ? reelScene(reel) : () => {};
      backgroundWord();
      // The pinned scenes may be made in any order (each component has its own effect): sort them by page position.
      // One frame later, so the how-it-works pin (made in a later effect) exists first; after an in-app visit there is
      // no load event to refresh the positions again.
      const settle = requestAnimationFrame(() => {
        ScrollTrigger.sort();
        ScrollTrigger.refresh();
      });

      // Section titles: the words rise out of a mask once, as the title comes on screen (done in about 1 s).
      document.querySelectorAll<HTMLElement>("main .section-title").forEach((title) => {
        const split = SplitText.create(title, { type: "words", mask: "words", aria: "auto" });
        splits.push(split);
        gsap.from(split.words, {
          yPercent: 110,
          duration: 0.8,
          stagger: 0.06,
          ease: PEN_EASE,
          scrollTrigger: { trigger: title, start: "top 85%", once: true, refreshPriority: -1 },
        });
      });

      // Table rows and the blocks under each title slide up a little, one after another, once.
      document.querySelectorAll<HTMLElement>("main [data-rows]").forEach((group) => {
        const rows = group.querySelectorAll(":scope > *");
        gsap.from(rows, {
          y: 24,
          clipPath: "inset(0% 0% 100% 0%)",
          duration: 0.6,
          stagger: 0.05,
          ease: "expo.out",
          clearProps: "transform,clipPath",
          scrollTrigger: { trigger: group, start: "top 88%", once: true, refreshPriority: -1 },
        });
      });

      return () => {
        cancelAnimationFrame(settle);
        reelOff();
        splits.forEach((s) => s.revert());
      };
    });

    // Hover only where there is a real pointer.
    mm.add("(hover: hover) and (pointer: fine)", () => {
      const off: (() => void)[] = [];

      document.querySelectorAll<HTMLElement>("main .btn").forEach((btn) => {
        const x = gsap.quickTo(btn, "x", { duration: 0.4, ease: "power3.out" });
        const y = gsap.quickTo(btn, "y", { duration: 0.4, ease: "power3.out" });
        const move = (e: PointerEvent) => {
          const r = btn.getBoundingClientRect();
          x((e.clientX - (r.left + r.width / 2)) * MAGNET_PULL);
          y((e.clientY - (r.top + r.height / 2)) * MAGNET_PULL);
        };
        const leave = () => {
          x(0);
          y(0);
        };
        btn.addEventListener("pointermove", move);
        btn.addEventListener("pointerleave", leave);
        off.push(() => {
          btn.removeEventListener("pointermove", move);
          btn.removeEventListener("pointerleave", leave);
          gsap.set(btn, { clearProps: "transform" });
        });
      });

      document.querySelectorAll<HTMLElement>("[data-tilt]").forEach((card) => {
        const inner = card.firstElementChild instanceof HTMLElement ? card.firstElementChild : card;
        gsap.set(card, { perspective: 1200 });
        const rx = gsap.quickTo(inner, "rotationX", { duration: 0.6, ease: "power3.out" });
        const ry = gsap.quickTo(inner, "rotationY", { duration: 0.6, ease: "power3.out" });
        const move = (e: PointerEvent) => {
          const r = card.getBoundingClientRect();
          ry(((e.clientX - r.left) / r.width - 0.5) * 2 * TILT_MAX);
          rx(-((e.clientY - r.top) / r.height - 0.5) * 2 * TILT_MAX);
        };
        const leave = () => {
          rx(0);
          ry(0);
        };
        card.addEventListener("pointermove", move);
        card.addEventListener("pointerleave", leave);
        off.push(() => {
          card.removeEventListener("pointermove", move);
          card.removeEventListener("pointerleave", leave);
          gsap.set(inner, { clearProps: "transform" });
        });
      });

      return () => off.forEach((f) => f());
    });

    return () => mm.revert();
  }, []);

  return null;
}
