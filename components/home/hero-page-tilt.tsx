"use client";
// The hero page leans a little toward the pointer (job 050). Only where there is a real pointer, with motion allowed.
// It writes two CSS variables (--tx, --ty, from -1 to 1) that app/home.css turns into a small 3D turn and a moving
// sheen. It eases toward the pointer and stops its frame loop once it has caught up, so nothing runs while idle.
import { useEffect, useRef, type ReactNode } from "react";
import { prefersReducedMotion } from "@/lib/motion/gsap";

/** How much of the remaining distance each frame covers (0..1): lower is slower and softer. */
const FOLLOW = 0.08;
/** Close enough to stop the frame loop. */
const SETTLED = 0.001;

export function HeroPageTilt({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const now = { x: 0, y: 0 };
    const want = { x: 0, y: 0 };
    let frame = 0;
    // Only follow the pointer while the page is on screen; off screen, moves elsewhere on the page cost nothing.
    let onScreen = true;
    const step = () => {
      now.x += (want.x - now.x) * FOLLOW;
      now.y += (want.y - now.y) * FOLLOW;
      el.style.setProperty("--tx", now.x.toFixed(4));
      el.style.setProperty("--ty", now.y.toFixed(4));
      const done = Math.abs(want.x - now.x) < SETTLED && Math.abs(want.y - now.y) < SETTLED;
      frame = done ? 0 : requestAnimationFrame(step);
    };
    const move = (e: PointerEvent) => {
      if (!onScreen) return;
      want.x = (e.clientX / window.innerWidth) * 2 - 1;
      want.y = (e.clientY / window.innerHeight) * 2 - 1;
      if (!frame) frame = requestAnimationFrame(step);
    };
    const leave = () => {
      want.x = 0;
      want.y = 0;
      if (!frame) frame = requestAnimationFrame(step);
    };
    const seen = new IntersectionObserver(([entry]) => {
      onScreen = entry?.isIntersecting ?? true;
    });
    seen.observe(el);
    window.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      seen.disconnect();
      window.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div ref={ref} className="bh-pg-tilt">
      {children}
    </div>
  );
}
