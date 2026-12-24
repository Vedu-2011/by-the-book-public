"use client";
// The home page's scroll scenes (round 5, ~/Hackathons/_coord/design/MOTION-SYSTEM.md), ported from the house pattern:
//  (a) scrubStatement: the statement's words fill from pale to ink as it crosses the screen.
//  (c) reelScene: the row of real findings pins and slides sideways (wide screens; phones swipe it with scroll snap).
//  (d) backgroundWord: the giant pale word behind the close drifts sideways at its own speed.
// Text is never faded with opacity; the fill only changes
// -webkit-text-fill-color. Callers run these inside gsap.matchMedia, so reduced motion never gets here.
import { SplitText } from "gsap/SplitText";
import { OUT_EASE, setupGsap } from "./gsap";

/** Warm gray to full ink for the statement fill (ink = --ink #121821). The gray is opaque and about 3.5:1 on the page,
 *  so even the unfilled words pass contrast for large text (axe reads the fill color, not only `color`). */
const FILL = { dim: "rgb(138 128 121)", lit: "rgb(18 24 33)" } as const;

/** (a) Each [data-scrub-fill] fills word by word as it scrolls through the middle of the screen. */
export function scrubStatement(splits: SplitText[]): void {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-scrub-fill]").forEach((el) => {
    const split = SplitText.create(el, { type: "words", wordsClass: "w", aria: "none" });
    splits.push(split);
    gsap.set(split.words, { webkitTextFillColor: FILL.dim });
    gsap.to(split.words, {
      webkitTextFillColor: FILL.lit,
      stagger: 0.08,
      ease: "none",
      scrollTrigger: { trigger: el, start: "top 82%", end: "bottom 58%", scrub: 0.5 },
    });
  });
}

/** (c) The row pins and its track slides left by its overflow as you scroll. Returns a cleanup. */
export function reelScene(sec: HTMLElement): () => void {
  const gsap = setupGsap();
  const view = sec.querySelector<HTMLElement>("[data-reel-view]");
  const track = sec.querySelector<HTMLElement>("[data-reel-track]");
  if (!view || !track) return () => {};
  sec.classList.add("is-pinned");
  const distance = () => Math.max(0, track.scrollWidth - view.clientWidth);
  const cards = gsap.utils.toArray<HTMLElement>(".bh-card", track);
  gsap.from(cards, {
    y: 120,
    rotate: 3,
    duration: 0.9,
    ease: OUT_EASE,
    stagger: 0.07,
    clearProps: "transform",
    // The cards' own hover transition waits until GSAP lets go of their transform (home.css: [data-cards-in]).
    onComplete: () => {
      sec.dataset.cardsIn = "";
    },
    scrollTrigger: { trigger: sec, start: "top 60%", once: true, refreshPriority: -2 },
  });
  const slide = gsap.to(track, {
    x: () => -distance(),
    ease: "none",
    scrollTrigger: {
      // The inner view pins, not the full-bleed section: GSAP sizes a pinned element from its box minus its margins,
      // and the section's negative side margins made it 352 px too narrow (the row was cut off on the right).
      trigger: view,
      start: "top top",
      end: () => `+=${distance()}`,
      pin: view,
      pinSpacing: true,
      scrub: 0.6,
      invalidateOnRefresh: true,
      // Below the pinned how-it-works scene: measure after that pin has added its scroll space.
      refreshPriority: -1,
    },
  });
  // A keyboard user who tabs to a card that is off to the side: scroll the page to the point where the row shows it.
  const st = slide.scrollTrigger;
  const onFocus = (e: FocusEvent) => {
    const card = (e.target as HTMLElement).closest<HTMLElement>(".bh-card");
    if (!card || !st) return;
    // The card's place in the row (both boxes carry the same slide, so the difference ignores it).
    const left = card.getBoundingClientRect().left - track.getBoundingClientRect().left;
    const want = st.start + Math.min(distance(), Math.max(0, left - view.clientWidth * 0.2));
    window.scrollTo({ top: want, behavior: "instant" });
  };
  track.addEventListener("focusin", onFocus);
  return () => {
    track.removeEventListener("focusin", onFocus);
    sec.classList.remove("is-pinned");
    delete sec.dataset.cardsIn;
  };
}

/** (d) Every [data-bgword] drifts from right to left while its section crosses the screen. */
export function backgroundWord(): void {
  const gsap = setupGsap();
  document.querySelectorAll<HTMLElement>("[data-bgword]").forEach((el) => {
    const sec = el.closest("section") ?? el;
    gsap.fromTo(
      el,
      { xPercent: 6 },
      { xPercent: -14, ease: "none", scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: 0.6, refreshPriority: -3 } },
    );
  });
}
