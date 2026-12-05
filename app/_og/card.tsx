// The share image (Open Graph) layout for home and school pages: our headline in Archivo, the handbook sentence in
// Literata on a white page with the highlighter. Generated from the data; no photos of people.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };

const INK = "#1c1b19";
const INK_SOFT = "#57534e";
const CHALK = "#faf8f3";
const MARKER = "#fbe3d6";
const QUOTE_MAX = 210;

async function font(name: string): Promise<Buffer> {
  return readFile(path.join(process.cwd(), "app/_og/fonts", `${name}.woff`));
}

/** Long sentences are cut at a word with "…" so the image never clips mid-letter. */
export function shortQuote(quote: string, max = QUOTE_MAX): string {
  if (quote.length <= max) return quote;
  const cut = quote.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).replace(/[\s,;:.]+$/, "")}…`;
}

interface OgCardProps {
  /** Small line above the headline (e.g. district and city). */
  kicker?: string;
  headline: string;
  /** The handbook sentence, if there is one to show. */
  quote?: string;
  /** Under the sentence (e.g. "Page 31 · 2026-27 Parent Handbook"). */
  quoteSource?: string;
  /** Bottom line (e.g. "Appears to conflict with California Education Code § 49056. Not legal advice."). */
  footer: string;
}

export async function ogImage({ kicker, headline, quote, quoteSource, footer }: OgCardProps): Promise<ImageResponse> {
  const [heavy, semi, book] = await Promise.all([
    font("archivo-latin-800-normal"),
    font("archivo-latin-600-normal"),
    font("literata-latin-400-normal"),
  ]);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: CHALK,
          padding: "56px 64px",
          fontFamily: "Archivo",
          color: INK,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30, fontWeight: 800 }}>
          <div
            style={{
              width: 34,
              height: 40,
              background: "#ffffff",
              borderRadius: 5,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              padding: "0 7px",
              gap: 5,
            }}
          >
            <div style={{ height: 6, background: MARKER, borderRadius: 2 }} />
            <div style={{ height: 3, width: 14, background: "#c3ccd8", borderRadius: 2 }} />
          </div>
          By the Book
        </div>
        {kicker && (
          <div style={{ marginTop: 34, fontSize: 26, fontWeight: 600, color: INK_SOFT, display: "flex" }}>{kicker}</div>
        )}
        <div
          style={{
            marginTop: kicker ? 8 : 34,
            fontSize: quote ? 52 : 72,
            fontWeight: 800,
            lineHeight: 1.05,
            letterSpacing: -1,
            display: "flex",
          }}
        >
          {headline}
        </div>
        {quote && (
          <div
            style={{
              marginTop: 30,
              display: "flex",
              flexDirection: "column",
              background: "#ffffff",
              borderRadius: 10,
              padding: "24px 30px",
              boxShadow: "0 18px 40px -20px rgba(23,35,56,0.35)",
            }}
          >
            <div style={{ display: "flex", fontFamily: "Literata", fontSize: 29, lineHeight: 1.45 }}>
              <span style={{ background: MARKER, padding: "0 4px" }}>{shortQuote(quote)}</span>
            </div>
            {quoteSource && (
              <div style={{ marginTop: 12, fontSize: 20, fontWeight: 600, color: INK_SOFT, display: "flex" }}>
                {quoteSource}
              </div>
            )}
          </div>
        )}
        <div style={{ marginTop: "auto", fontSize: 22, fontWeight: 600, color: INK_SOFT, display: "flex" }}>
          {footer}
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Archivo", data: heavy, weight: 800, style: "normal" },
        { name: "Archivo", data: semi, weight: 600, style: "normal" },
        { name: "Literata", data: book, weight: 400, style: "normal" },
      ],
    },
  );
}
