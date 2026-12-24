"use client";
// The hero's 3D signature object (DESIGN-GUIDE section 6: "a handbook page that curls open" + the red pen). Round 3:
// the sheet wears the REAL page from the home example. Phones (under 768 px), browsers without WebGL and reduced-motion
// visitors keep the drawn picture below. On a wide screen with motion the drawing is hidden from the first paint (the
// head script adds `sig-wait`), the three.js scene loads after first paint, and when its first frame is drawn the
// sheet eases in (scale, blur, rise) as part of the load sequence, so there is no swap from drawing to 3D. If the
// scene never arrives, CSS shows the drawing after 4.5 s. Round 5 (job 040): the scene only starts loading once the hero
// timeline has landed (INTRO_DONE_EVENT), so the GPU work never competes with the first 2.5 s.
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import type { SignaturePage } from "@/components/home/signature-page-3d";
import { INTRO_DONE_EVENT } from "@/components/home/hero-motion";
import { prefersReducedMotion, setupGsap } from "@/lib/motion/gsap";

const PageScene = dynamic(() => import("@/components/home/signature-page-3d").then((m) => m.PageScene), {
  ssr: false,
  loading: () => null,
});

/** Smallest width that gets the live 3D scene. */
const SCENE_MIN_WIDTH = 768;
/** The class the head script puts on <html> while the drawing waits for the 3D sheet. */
export const SIG_WAIT_CLASS = "sig-wait";

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function SignatureSlot({ className = "", page }: { className?: string; page: SignaturePage | null }) {
  const [live, setLive] = useState(false);
  const [ready, setReady] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    if (!page || window.innerWidth < SCENE_MIN_WIDTH || prefersReducedMotion() || !webglAvailable()) {
      html.classList.remove(SIG_WAIT_CLASS);
      return;
    }
    const start = () => setLive(true);
    if (html.dataset.introDone) {
      start();
      return;
    }
    window.addEventListener(INTRO_DONE_EVENT, start, { once: true });
    return () => window.removeEventListener(INTRO_DONE_EVENT, start);
  }, [page]);

  useEffect(() => {
    const el = sheet.current;
    if (!ready || !el) return;
    document.documentElement.classList.remove(SIG_WAIT_CLASS);
    const gsap = setupGsap();
    const tween = gsap.fromTo(
      el,
      { opacity: 0, scale: 0.84, y: 48, rotate: -4, filter: "blur(14px)" },
      { opacity: 1, scale: 1, y: 0, rotate: 0, filter: "blur(0px)", duration: 1.1, ease: "expo.out", clearProps: "filter" },
    );
    return () => {
      tween.kill();
    };
  }, [ready]);

  return (
    <div aria-hidden className={`relative ${className}`} data-testid="signature-object">
      <PageDrawing
        className={`sig-drawing absolute inset-0 h-full w-full ${ready ? "invisible" : ""}`}
      />
      {live && page && (
        <div ref={sheet} className="sig-sheet absolute inset-0" style={{ opacity: 0 }}>
          <PageScene page={page} onReady={() => setReady(true)} />
        </div>
      )}
    </div>
  );
}

/** The still version: a handbook page with its corner curled up, lines of print, and one line struck in red pen. */
export function PageDrawing({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 420" className={className} role="presentation">
      <defs>
        <radialGradient id="sig-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ff9c82" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#ff9c82" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sig-paper" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#efe4da" />
        </linearGradient>
        <linearGradient id="sig-curl" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f3d8cc" />
          <stop offset="100%" stopColor="#ffffff" />
        </linearGradient>
        <filter id="sig-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="22" stdDeviation="18" floodColor="#1c2836" floodOpacity="0.22" />
        </filter>
      </defs>
      <circle cx="210" cy="210" r="190" fill="url(#sig-glow)" />
      <g transform="rotate(-8 200 210)" filter="url(#sig-shadow)">
        <path d="M100 60 H300 V300 Q300 340 262 360 H100 Z" fill="url(#sig-paper)" />
        <path d="M262 360 Q300 340 300 300 Q262 300 250 320 Q244 340 262 360 Z" fill="url(#sig-curl)" />
        {[96, 118, 140, 190, 212, 234, 256, 278].map((y, i) => (
          <rect key={y} x="124" y={y} width={i % 3 === 2 ? 110 : 150} height="8" rx="4" fill="#1c2836" opacity="0.16" />
        ))}
        <rect x="124" y="162" width="150" height="9" rx="4.5" fill="#1c2836" opacity="0.38" />
        <path d="M114 167 C160 160 220 172 286 163" stroke="#c8211b" strokeWidth="7" strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}
