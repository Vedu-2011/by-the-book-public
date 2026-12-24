/** Builds the "Open in email" link. No address is filled in: we never send anything. */
const MAX_MAILTO_LENGTH = 1900;

export function buildMailto(subject: string, body: string): string {
  const encode = (s: string) => encodeURIComponent(s).replace(/%0A/g, "%0D%0A");
  const subjectPart = encode(subject);
  let bodyText = body;
  let link = `mailto:?subject=${subjectPart}&body=${encode(bodyText)}`;
  // Some mail apps drop very long links. Keep the start (the quote and law) and say it was shortened.
  while (link.length > MAX_MAILTO_LENGTH && Array.from(bodyText).length > 200) {
    // Cut by whole characters (code points), so an emoji is never split in half and made un-encodable.
    const chars = Array.from(bodyText);
    bodyText = chars.slice(0, Math.floor(chars.length * 0.9)).join("").trimEnd();
    link = `mailto:?subject=${subjectPart}&body=${encode(bodyText + "…")}`;
  }
  return link;
}

/** Anchor id of one finding's note, so the top button can jump to it. */
export function noteAnchorId(findingId: string): string {
  return `note-${findingId.replace(/[^A-Za-z0-9_-]/g, "-")}`;
}
