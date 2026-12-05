// Pages whose payload is big enough that prefetching them from every page costs more than it saves (docs/AUDIT-1.md
// P5/P6: /map ≈ 49 KB and /method ≈ 15 KB on each route). Links to them still work normally on click.
// Plain module (not "use client") so both the client nav and the server footer/banner can call it.
const NO_PREFETCH = ["/map", "/method"];

/** `prefetch` for a <Link> to this path (English path, "#…" allowed): false for the costly pages, else Next's default. */
export function prefetchFor(path: string): false | undefined {
  const bare = path.split("#")[0].split("?")[0];
  return NO_PREFETCH.includes(bare) ? false : undefined;
}
