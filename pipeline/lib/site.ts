// "Site" = the registrable domain. Rate limits and "same-site" both use it, so a district and its school
// subdomains (brown.example-district.org, example-district.org) share one polite 1-request-per-second budget.

/** Suffixes where the registrable part is longer than two labels. */
const MULTI_LABEL_SUFFIXES = ["k12.ca.us", "ca.us", "ca.gov", "co.uk"];

export function siteKey(hostname: string): string {
  const host = hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  const labels = host.split(".");
  for (const suffix of MULTI_LABEL_SUFFIXES) {
    if (host === suffix) return host;
    if (host.endsWith(`.${suffix}`)) {
      const keep = suffix.split(".").length + 1;
      return labels.slice(-keep).join(".");
    }
  }
  return labels.slice(-2).join(".");
}

export function sameSite(a: URL, b: URL): boolean {
  return siteKey(a.hostname) === siteKey(b.hostname);
}
