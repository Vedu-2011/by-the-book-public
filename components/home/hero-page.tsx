// The hero object (job 050): the REAL page from the home example, big, tilted and lit, with the marked sentence and
// the red margin note. Plain HTML and CSS (app/home.css, "the hero page"), so it is sharp, readable and on screen from
// the first frame; it no longer waits for a 3D scene. Wide screens: it sits to the right of the headline and leans
// toward the pointer (HeroPageTilt). Phones: it sits under the search, still. Decorative copy of the scene below
// (the pinned "check it yourself" scene has the same page with its alt text, link and law), so it is aria-hidden.
import Image from "next/image";
import type { CSSProperties } from "react";
import type { SignaturePage } from "@/components/home/signature-page-3d";
import { HeroPageTilt } from "@/components/home/hero-page-tilt";

/** Share of the page's width the picture band shows (bigger print than the whole page), and its height per width. */
const BAND_MIN_WIDTH = 0.55;
const BAND_ASPECT = 0.46;

const pct = (n: number) => `${(n * 100).toFixed(3)}%`;
const clamp = (n: number, lo: number, hi: number) => Math.min(Math.max(n, lo), hi);

/** Where to cut the picture: a band around the first marked sentence, in the picture's own pixels. */
function band(page: SignaturePage) {
  const W = page.width;
  const H = page.height;
  const first = page.boxes[0];
  const srcW = W * clamp((first?.w ?? 1) * 1.12, BAND_MIN_WIDTH, 1);
  const srcH = Math.min(H, srcW * BAND_ASPECT);
  const cx = first ? (first.x + first.w / 2) * W : W / 2;
  const cy = first ? (first.y + first.h / 2) * H : H / 2;
  const sx = clamp(cx - srcW / 2, 0, W - srcW);
  const sy = clamp(cy - srcH / 2, 0, H - srcH);
  return { W, H, srcW, srcH, sx, sy };
}

export function HeroPage({ page, className = "" }: { page: SignaturePage; className?: string }) {
  const { W, H, srcW, srcH, sx, sy } = band(page);
  return (
    <div aria-hidden className={`bh-sig ${className}`} data-testid="signature-object">
      <span className="bh-pg-glow" />
      <div className="bh-pg-in">
        <HeroPageTilt>
          <div className="bh-pg">
            <p className="bh-pg-head">
              <span className="bh-pg-title">{page.title}</span>
              <span className="bh-pg-num">{page.pageLabel}</span>
            </p>
            <div className="bh-pg-band" style={{ aspectRatio: `${srcW} / ${srcH}` }}>
              <Image
                src={page.image}
                width={page.width}
                height={page.height}
                alt=""
                loading="eager"
                sizes="(min-width: 768px) 46vw, 90vw"
                className="bh-pg-img"
                style={{ width: pct(W / srcW), left: pct(-sx / srcW), top: pct(-sy / srcH) }}
              />
              {page.boxes.map((b, i) => (
                <span
                  key={i}
                  className="bh-pg-mark"
                  style={
                    {
                      left: pct((b.x * W - sx) / srcW),
                      top: pct((b.y * H - sy) / srcH),
                      width: pct((b.w * W) / srcW),
                      height: pct((b.h * H) / srcH),
                      "--d": `${i * 120}ms`,
                    } as CSSProperties
                  }
                />
              ))}
            </div>
            <div className="bh-pg-quote">
              <p className="bh-pg-q">{page.quote}</p>
              <p className="bh-pg-note">
                <span className="bh-pg-bracket" />
                <span className="bh-pg-cite">{page.cite}</span>
              </p>
            </div>
            <span className="bh-pg-sheen" />
          </div>
        </HeroPageTilt>
      </div>
    </div>
  );
}
