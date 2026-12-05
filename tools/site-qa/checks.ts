// Checks that run INSIDE the page (page.evaluate). Self-contained: no imports, no outside variables.
export type PageCheckInput = { banned: string; leftover: string; spanish: boolean };
export type PageCheckResult = {
  sideways: { scrollWidth: number; clientWidth: number; culprits: string[] } | null;
  clipped: { where: string; text: string }[];
  overlaps: { a: string; b: string; text: string }[];
  imgNoAlt: string[];
  englishOnSpanish: string[];
  /** English names and titles (Title Case: school names, handbook titles) on a Spanish page, not marked lang="en". */
  englishNames: string[];
  banned: { text: string; quoted: boolean }[];
  leftover: string[];
  links: string[];
};

export function pageChecks(input: PageCheckInput): PageCheckResult {
  const MAX_ITEMS = 12;
  const cut = (text: string, n = 140) => (text.length > n ? `${text.slice(0, n)}…` : text);
  const clean = (text: string) => text.replace(/\s+/g, " ").trim();
  const describe = (el: Element): string => {
    const id = el.id ? `#${el.id}` : "";
    const cls = typeof el.className === "string" ? el.className.split(/\s+/).filter(Boolean).slice(0, 2).map((c) => `.${c}`).join("") : "";
    const label = clean(el.textContent ?? "").slice(0, 40);
    return `${el.tagName.toLowerCase()}${id}${cls}${label ? ` "${label}"` : ""}`;
  };
  const visible = (el: Element) => {
    const style = getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden") return false;
    // A parent faded to nothing (a slide that is not shown) hides its text too.
    for (let node: Element | null = el; node; node = node.parentElement) if (Number(getComputedStyle(node).opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 2 && rect.height > 2;
  };
  type Box = { left: number; top: number; right: number; bottom: number };
  /** The part of the page an element can show: its own box and every box above it that hides overflow. */
  const clipOf = (el: Element): Box | null => {
    let box: Box = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };
    for (let node: Element | null = el; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (!/hidden|clip|auto|scroll/.test(style.overflowX + style.overflowY)) continue;
      const r = node.getBoundingClientRect();
      box = { left: Math.max(box.left, r.left), top: Math.max(box.top, r.top), right: Math.min(box.right, r.right), bottom: Math.min(box.bottom, r.bottom) };
      if (box.right <= box.left || box.bottom <= box.top) return null;
    }
    return box;
  };
  // Screen-reader-only text is 1px and clipped on purpose.
  const srOnly = (el: Element) => Boolean(el.closest(".sr-only, [aria-hidden='true']"))
    // Content of a closed <details> is not shown (only its <summary> is).
    || Boolean(el.closest("details:not([open])") && !el.closest("summary"));
  const quoted = (el: Element) => Boolean(el.closest("blockquote, q, .font-book"));
  const vw = document.documentElement.clientWidth;

  // Elements that hold their own text (a direct, non-empty text node).
  const textEls = [...document.body.querySelectorAll("*")].filter((el) =>
    !["SCRIPT", "STYLE", "NOSCRIPT", "SVG", "TEMPLATE"].includes(el.tagName)
    && [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim().length > 0));

  // 1. Sideways scrolling: the page is wider than the window. Name the widest elements that stick out.
  let sideways: PageCheckResult["sideways"] = null;
  const scrollWidth = document.documentElement.scrollWidth;
  if (scrollWidth > vw + 1) {
    const culprits = [...document.body.querySelectorAll("*")]
      .filter((el) => visible(el) && el.getBoundingClientRect().right > vw + 1 && !el.closest("[style*='overflow'], .overflow-x-auto, .overflow-auto"))
      .sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)
      .slice(0, 5).map(describe);
    sideways = { scrollWidth, clientWidth: vw, culprits };
  }

  // 2. Text cut off: a box that hides overflow but whose text is bigger than the box (ellipsis and line-clamp are on purpose).
  const clipped: PageCheckResult["clipped"] = [];
  for (const el of textEls) {
    if (clipped.length >= MAX_ITEMS || srOnly(el) || !visible(el)) continue;
    const style = getComputedStyle(el);
    const hides = /hidden|clip/.test(style.overflowX + style.overflowY + style.overflow);
    const onPurpose = style.textOverflow === "ellipsis" || (style.webkitLineClamp !== "none" && style.webkitLineClamp !== "");
    if (hides && !onPurpose && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 4)) {
      clipped.push({ where: describe(el), text: cut(clean(el.textContent ?? ""), 80) });
    }
    // Text running past the right edge of the window.
    const rect = el.getBoundingClientRect();
    if (rect.right > vw + 2 && !el.closest(".overflow-x-auto, .overflow-auto") && clipped.length < MAX_ITEMS) {
      clipped.push({ where: `${describe(el)} (past the right edge)`, text: cut(clean(el.textContent ?? ""), 80) });
    }
  }

  // 3. Overlapping text: two text boxes (neither inside the other) that cover each other.
  const boxes = textEls.filter((el) => visible(el) && !srOnly(el)).slice(0, 700).map((el) => {
    const clip = clipOf(el);
    // Only the element's OWN text (a screen-reader-only child is measured, and skipped, on its own).
    const ownRects = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim()).flatMap((n) => {
      const range = document.createRange();
      range.selectNodeContents(n);
      return [...range.getClientRects()];
    });
    // Only the part of each line that can be seen (text scrolled or cut out of its box can't overlap anything).
    const rects = clip === null ? [] : ownRects.map((r) => ({
      left: Math.max(r.left, clip.left), top: Math.max(r.top, clip.top), right: Math.min(r.right, clip.right), bottom: Math.min(r.bottom, clip.bottom),
    })).map((r) => ({ ...r, width: r.right - r.left, height: r.bottom - r.top })).filter((r) => r.width > 1 && r.height > 1);
    return { el, rects };
  });
  /**
   * Both texts really show at that spot: the top-most element there is one of them (or inside one). Text covered by a
   * full-screen layer (the story deck over the site header) is hidden, not overlapping. Scrolls the spot into view.
   */
  const shownOnTop = (spot: { x: number; y: number }, a: Element, b: Element) => {
    const startY = window.scrollY;
    let y = spot.y;
    if (y < 0 || y > window.innerHeight) { window.scrollBy(0, y - window.innerHeight / 2); y -= window.scrollY - startY; }
    const top = document.elementFromPoint(spot.x, y);
    window.scrollTo(0, startY);
    if (!top) return false;
    const upper = a.contains(top) || top.contains(a) ? a : b.contains(top) || top.contains(b) ? b : null;
    if (!upper) return false;
    // The lower text shows through only if no box between the top text and the pair's common parent paints a background.
    const lower = upper === a ? b : a;
    for (let node: Element | null = upper; node && !node.contains(lower); node = node.parentElement) {
      const style = getComputedStyle(node);
      const painted = style.backgroundImage !== "none" || !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(style.backgroundColor);
      if (painted) return false;
    }
    return true;
  };
  const overlaps: PageCheckResult["overlaps"] = [];
  for (let i = 0; i < boxes.length && overlaps.length < MAX_ITEMS; i += 1) {
    for (let j = i + 1; j < boxes.length && overlaps.length < MAX_ITEMS; j += 1) {
      const a = boxes[i];
      const b = boxes[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      let spot: { x: number; y: number } | null = null;
      for (const r of a.rects) for (const s of b.rects) {
        const w = Math.min(r.right, s.right) - Math.max(r.left, s.left);
        const h = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top);
        if (!spot && w > 4 && h > 4 && w * h > 0.3 * Math.min(r.width * r.height, s.width * s.height)) {
          spot = { x: Math.max(r.left, s.left) + w / 2, y: Math.max(r.top, s.top) + h / 2 };
        }
      }
      if (spot && shownOnTop(spot, a.el, b.el)) overlaps.push({ a: describe(a.el), b: describe(b.el), text: cut(`${clean(a.el.textContent ?? "")} ⟂ ${clean(b.el.textContent ?? "")}`, 120) });
    }
  }

  // 4. Images without alt text (alt="" is fine: decorative).
  const imgNoAlt = [...document.images].filter((img) => !img.hasAttribute("alt")).map((img) => img.currentSrc || img.src).slice(0, MAX_ITEMS);

  // 5. English left on a Spanish page: text whose language is Spanish (not inside lang="en") that reads as English.
  const englishOnSpanish: string[] = [];
  const englishNames: string[] = [];
  if (input.spanish) {
    const EN = new Set(["the", "and", "of", "to", "your", "you", "this", "that", "with", "for", "is", "are", "was", "what", "how", "school", "schools", "handbook", "handbooks", "read", "find", "about", "our", "from", "it", "not", "more", "all", "see", "here", "we", "they", "check", "law", "laws", "page", "back", "search", "open", "loading", "results", "found", "each", "which", "who", "why", "when", "can", "will", "have", "has"]);
    const ES = new Set(["el", "la", "los", "las", "de", "del", "y", "que", "en", "un", "una", "por", "para", "con", "su", "sus", "es", "se", "no", "más", "al", "lo", "como", "escuela", "escuelas", "ley", "leyes", "manual", "manuales", "página", "qué", "cómo", "esta", "este", "son", "hay"]);
    const UI = new Set(["search", "home", "back", "next", "previous", "menu", "close", "download", "share", "loading", "submit", "cancel", "results", "copy", "copied", "open", "read more", "see all", "learn more"]);
    const looksEnglish = (text: string) => {
      const words = text.toLowerCase().match(/[a-záéíóúñü']+/g) ?? [];
      if (words.length === 0) return false;
      if (words.length <= 2) return UI.has(words.join(" "));
      const en = words.filter((w) => EN.has(w)).length;
      const es = words.filter((w) => ES.has(w)).length;
      return en >= 2 && en > es * 2;
    };
    const seen = new Set<string>();
    const titleCase = (text: string) => {
      const long = (text.match(/[A-Za-zÁÉÍÓÚÑáéíóúñ][\w'’-]{3,}/g) ?? []);
      return long.length > 0 && long.filter((w) => /^[A-ZÁÉÍÓÚÑ]/.test(w)).length / long.length >= 0.7;
    };
    const add = (text: string) => {
      const t = cut(clean(text));
      const list = titleCase(t.replace(/^\[[a-z-]+\] /, "")) ? englishNames : englishOnSpanish;
      if (t && !seen.has(t) && list.length < MAX_ITEMS) { seen.add(t); list.push(t); }
    };
    for (const el of textEls) {
      const lang = (el.closest("[lang]")?.getAttribute("lang") ?? "").toLowerCase();
      if (!lang.startsWith("es") || quoted(el)) continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? "").join(" ");
      if (looksEnglish(own)) add(own);
    }
    for (const el of document.querySelectorAll("[placeholder], [aria-label], [title], img[alt]")) {
      const lang = (el.closest("[lang]")?.getAttribute("lang") ?? "").toLowerCase();
      if (!lang.startsWith("es")) continue;
      for (const attr of ["placeholder", "aria-label", "title", "alt"]) {
        const value = el.getAttribute(attr);
        if (value && looksEnglish(value)) add(`[${attr}] ${value}`);
      }
    }
  }

  // 6–7. Banned words and leftovers, in visible text (and in labels screen readers read).
  const bannedRe = new RegExp(input.banned, "i");
  const leftoverRe = new RegExp(input.leftover);
  const banned: PageCheckResult["banned"] = [];
  const leftover: string[] = [];
  for (const el of textEls) {
    const own = clean([...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE).map((n) => n.textContent ?? "").join(" "));
    if (!own) continue;
    if (bannedRe.test(own) && banned.length < MAX_ITEMS) {
      const m = own.match(bannedRe);
      const at = m?.index ?? 0;
      banned.push({ text: cut(own.slice(Math.max(0, at - 60), at + 80)), quoted: quoted(el) });
    }
    if (leftoverRe.test(own) && !quoted(el) && leftover.length < MAX_ITEMS) leftover.push(cut(own));
  }

  const links = [...new Set([...document.querySelectorAll("a[href]")].map((a) => (a as HTMLAnchorElement).href))];
  return { sideways, clipped, overlaps, imgNoAlt, englishOnSpanish, englishNames, banned, leftover, links };
}
