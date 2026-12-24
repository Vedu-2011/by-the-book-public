"use client";
// The landing page's motion system (house style, round 2): Lenis smooth scroll driven by the GSAP ticker, with
// ScrollTrigger kept in step. Only the home page uses it; the tool pages (school, check, map) scroll natively and
// stay fast (DESIGN-GUIDE section 7). With prefers-reduced-motion there is no Lenis: the page scrolls natively and
// every reveal is shown in its final state at once (HeroMotion and HowScene check the same setting).
import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect, type ReactNode } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReducedMotion, setupGsap } from "@/lib/motion/gsap";

/** GSAP's default lag smoothing, put back when the home page unmounts. */
const LAG_THRESHOLD_MS = 500;
const LAG_ADJUSTED_MS = 33;

export function Motion({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    const gsap = setupGsap();
    const lenis = new Lenis({ autoRaf: false, anchors: true });
    lenis.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(LAG_THRESHOLD_MS, LAG_ADJUSTED_MS);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
