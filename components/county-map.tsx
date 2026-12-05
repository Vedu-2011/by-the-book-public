"use client";

import Link from "next/link";
import { useId, useState, type KeyboardEvent } from "react";
import { BUCKET_FILL } from "@/lib/ui/map";
import { useT } from "@/lib/ui/use-lang";

export interface MapCounty {
  fips: string;
  name: string;
  d: string;
  bucket: 0 | 1 | 2 | 3 | 4 | null;
  label: string; // full sentence for screen readers and the panel
  schools: number;
  handbooksRead: number;
  handbooksWithClear: number;
  shareText: string | null;
  topSchools: { cds: string; name: string; status: string }[];
  moreSchools: number;
}

interface CountyMapProps {
  /** Where school links go: "" for California, "/il" for Illinois. */
  schoolBase?: string;
  width: number;
  height: number;
  counties: MapCounty[];
  text: {
    mapLabel: string;
    pick: string;
    schools: string; // {n}
    read: string; // {n}
    withClear: string; // {n}
    share: string; // {share}
    notRead: string;
    schoolsTitle: string;
    more: string; // {n}
    noSchools: string;
  };
}

export function CountyMap({ schoolBase = "", width, height, counties, text }: CountyMapProps) {
  const { href } = useT();
  const patternId = useId().replace(/:/g, "");
  const [selected, setSelected] = useState<string | null>(null);
  const county = counties.find((c) => c.fips === selected) ?? null;

  function onKey(event: KeyboardEvent, fips: string) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setSelected(fips);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full max-w-[34rem] justify-self-center"
        role="group"
        aria-label={text.mapLabel}
      >
        <defs>
          <pattern id={patternId} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="7" height="7" fill="#f4f6f9" />
            <line x1="0" y1="0" x2="0" y2="7" stroke="#b7c3d1" strokeWidth="2.5" />
          </pattern>
        </defs>
        {counties.map((c) => (
          <path
            key={c.fips}
            d={c.d}
            role="button"
            tabIndex={0}
            aria-label={c.label}
            aria-pressed={selected === c.fips}
            onClick={() => setSelected(c.fips)}
            onKeyDown={(e) => onKey(e, c.fips)}
            fill={c.bucket === null ? `url(#${patternId})` : BUCKET_FILL[c.bucket]}
            stroke={selected === c.fips ? "#172338" : "#ffffff"}
            strokeWidth={selected === c.fips ? 3 : 1}
            className="cursor-pointer outline-none transition-[stroke-width] focus-visible:[stroke:#172338] focus-visible:[stroke-width:3]"
          />
        ))}
      </svg>

      <div aria-live="polite" className="self-start rule-top">
        {!county ? (
          <p className="text-ink-soft">{text.pick}</p>
        ) : (
          <div className="flex flex-col gap-3">
            <h2 className="display text-[2rem] leading-tight">{county.name}</h2>
            <ul className="flex flex-col gap-1">
              <li>{text.schools.replace("{n}", county.schools.toLocaleString("en-US"))}</li>
              {county.handbooksRead > 0 ? (
                <>
                  <li>{text.read.replace("{n}", county.handbooksRead.toLocaleString("en-US"))}</li>
                  <li className="font-bold">
                    {text.withClear.replace("{n}", county.handbooksWithClear.toLocaleString("en-US"))}
                  </li>
                  {county.shareText && <li>{text.share.replace("{share}", county.shareText)}</li>}
                </>
              ) : (
                <li className="font-bold">{text.notRead}</li>
              )}
            </ul>
            <h3 className="mt-2 font-bold">{text.schoolsTitle}</h3>
            {county.topSchools.length === 0 ? (
              <p className="text-ink-soft">{text.noSchools}</p>
            ) : (
              <ul className="flex max-h-80 flex-col gap-1.5 overflow-y-auto pr-1">
                {county.topSchools.map((s) => (
                  <li key={s.cds}>
                    <Link
                      href={href(`${schoolBase}/school/${s.cds}`)}
                      className="block rounded-lg bg-paper px-4 py-2.5 no-underline hover:bg-marker-soft focus-visible:bg-marker-soft"
                    >
                      <span className="block font-bold">{s.name}</span>
                      <span className="block text-[0.9rem] text-ink-soft">{s.status}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {county.moreSchools > 0 && (
              <p className="text-ink-soft">{text.more.replace("{n}", county.moreSchools.toLocaleString("en-US"))}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
