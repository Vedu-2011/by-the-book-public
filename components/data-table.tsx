// A plain striped table for research numbers (used by /research, /data and /data/codebook).
import type { ReactNode } from "react";

interface DataTableProps {
  head: string[];
  rows: ReactNode[][];
  label: string;
  minWidth?: string;
}

export function DataTable({ head, rows, label, minWidth = "min-w-[34rem]" }: DataTableProps) {
  return (
    // Focusable so keyboard users can scroll a wide table sideways on a phone (axe: scrollable-region-focusable).
    <div className="relative max-w-full min-w-0 overflow-x-auto rounded-md bg-desk p-2 focus-visible:outline-2 sm:p-3" tabIndex={0} role="region" aria-label={label}>
      <table className={`tnum w-full ${minWidth} border-collapse text-left text-[0.95rem]`} aria-label={label}>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 font-bold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className={i % 2 === 0 ? "bg-paper" : ""}>
              {row.map((cell, j) => (
                <td key={j} className="px-3 py-2 align-top">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Turns `code` spans in codebook text into <code> elements. */
export function withCode(text: string): ReactNode[] {
  return text.split(/(`[^`]+`)/).map((part, i) =>
    part.startsWith("`") && part.endsWith("`") && part.length > 1 ? (
      // Column names and values are English identifiers from the files: lang="en" so /es screen readers say them right.
      <code key={i} className="rounded bg-paper px-1 font-mono text-[0.9em]" lang="en">
        {part.slice(1, -1)}
      </code>
    ) : (
      part
    ),
  );
}
