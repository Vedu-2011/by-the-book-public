// The popup: reads the active tab's link (activeTab, only after the user clicks the extension), sends it to the
// site's live check when they press the button, and draws the answer. Nothing is stored; no page is ever read.
import {
  NOTE_TEXT,
  POPUP_TEXT,
  fullCheckLink,
  pageLink,
  problemView,
  runCheck,
  stageText,
  tabLabel,
  tabTarget,
  toView,
  type FindingView,
  type ResultView,
} from "./check-client";

const root = document.getElementById("app")!;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: { className?: string; text?: string; attrs?: Record<string, string> } = {},
  children: (Node | null)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (props.className) node.className = props.className;
  if (props.text !== undefined) node.textContent = props.text;
  for (const [key, value] of Object.entries(props.attrs ?? {})) node.setAttribute(key, value);
  for (const child of children) if (child) node.append(child);
  return node;
}

function outLink(href: string, text: string, className = "link"): HTMLAnchorElement {
  return el("a", { className, text, attrs: { href, target: "_blank", rel: "noopener noreferrer" } });
}

function header(label: string | null): HTMLElement {
  return el("header", { className: "top" }, [
    el("p", { className: "brand", text: POPUP_TEXT.name }),
    el("p", { className: "tagline", text: POPUP_TEXT.tagline }),
    label ? el("p", { className: "tab", attrs: { "data-testid": "tab-label" } }, [el("span", { text: "This tab: " }), el("strong", { text: label })]) : null,
  ]);
}

function show(...nodes: (Node | null)[]) {
  root.replaceChildren(...nodes.filter((n): n is Node => n !== null));
}

function noteBlock(finding: FindingView): HTMLElement {
  const box = el("div", { className: "note", attrs: { hidden: "", "data-testid": "note" } });
  const status = el("span", { className: "status", attrs: { role: "status" } });
  const textarea = el("textarea", { className: "note-text", attrs: { readonly: "", rows: "9", "aria-label": NOTE_TEXT.label } });
  textarea.value = finding.note;
  const copy = el("button", { className: "btn", text: NOTE_TEXT.copy, attrs: { type: "button", "data-testid": "note-copy" } });
  copy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(finding.note);
      status.textContent = NOTE_TEXT.copied;
    } catch {
      textarea.select();
      status.textContent = NOTE_TEXT.copyFailed;
    }
  });
  box.append(
    el("p", { className: "note-label", text: NOTE_TEXT.label }),
    el("p", { className: "small", text: NOTE_TEXT.help }),
    textarea,
    el("div", { className: "row" }, [
      copy,
      el("a", { className: "btn-quiet", text: NOTE_TEXT.email, attrs: { href: finding.mailto, target: "_blank", "data-testid": "note-mailto" } }),
      status,
    ]),
  );
  const toggle = el("button", { className: "btn-quiet", text: NOTE_TEXT.draft, attrs: { type: "button", "aria-expanded": "false", "data-testid": "note-draft" } });
  toggle.addEventListener("click", () => {
    const open = box.hidden;
    box.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) textarea.focus();
  });
  return el("div", {}, [toggle, box]);
}

function findingBlock(finding: FindingView): HTMLElement {
  return el("article", { className: `finding ${finding.level}`, attrs: { "data-testid": "finding" } }, [
    el("p", { className: "level", text: `${finding.levelLabel} · ${finding.pageLabel}` }),
    el("blockquote", { className: "quote" }, [el("mark", { text: finding.quote })]),
    el("p", { className: "law" }, [
      el("span", { text: `${finding.lawTitle}. ` }),
      outLink(finding.lawUrl, finding.lawCite),
    ]),
    el("p", { className: "small" }, [
      outLink(pageLink(finding.sourceUrl, finding.page), POPUP_TEXT.openFile),
      el("span", { text: ` · ${finding.readOn}` }),
    ]),
    noteBlock(finding),
  ]);
}

function resultBlock(view: ResultView, url: string | null): HTMLElement {
  const box = el("section", { className: `result ${view.kind}`, attrs: { "data-testid": `result-${view.kind}`, "aria-live": "polite" } });
  if (view.kind === "cant_tell") {
    box.append(
      el("p", { className: "verdict-label", text: POPUP_TEXT.cantTell }),
      el("h1", { className: "verdict", text: view.title }),
      el("p", { text: view.body }),
    );
  } else {
    box.append(el("h1", { className: "verdict", text: view.title }));
    if (view.kind === "found") {
      if (view.extra) box.append(el("p", { className: "small", text: view.extra }));
      for (const finding of view.findings) box.append(findingBlock(finding));
      box.append(el("p", { className: "small", text: POPUP_TEXT.notLegalAdvice }));
    } else {
      box.append(el("p", { text: view.body }));
    }
    box.append(el("p", { className: "small", text: [view.pagesRead, view.pageLimit].filter(Boolean).join(" ") }));
  }
  if (view.kind === "cant_tell" && view.link) box.append(el("p", { className: "small" }, [outLink(view.link.href, view.link.text)]));
  else if (url) box.append(el("p", { className: "small" }, [outLink(fullCheckLink(url), POPUP_TEXT.fullCheck)]));
  return box;
}

async function activeTab(): Promise<{ url: string | undefined; title: string | undefined }> {
  // Preview mode for tests and screenshots: popup.html?url=<link>. Only the extension itself can open its pages.
  const preview = new URLSearchParams(location.search).get("url");
  if (preview) return { url: preview, title: new URLSearchParams(location.search).get("title") ?? undefined };
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return { url: tab?.url, title: tab?.title };
  } catch {
    return { url: undefined, title: undefined };
  }
}

async function start() {
  const tab = await activeTab();
  const target = tabTarget(tab.url);
  if ("problem" in target) {
    show(header(null), resultBlock(problemView(target.problem), null));
    return;
  }
  const label = tabLabel(target.url, tab.title);
  const footer = el("p", { className: "small privacy", text: POPUP_TEXT.privacy });
  const button = el("button", { className: "btn big", text: POPUP_TEXT.button, attrs: { type: "button", "data-testid": "check" } });
  show(header(label), button, footer);

  button.addEventListener("click", async () => {
    const progress = el("p", { className: "progress", text: POPUP_TEXT.running, attrs: { role: "status", "data-testid": "progress" } });
    button.disabled = true;
    button.textContent = POPUP_TEXT.running;
    show(header(label), button, progress, footer);
    const outcome = await runCheck(target.url, (stage) => {
      progress.textContent = stageText(stage);
    });
    const again = el("button", { className: "btn-quiet", text: POPUP_TEXT.again, attrs: { type: "button" } });
    again.addEventListener("click", () => void start());
    show(header(label), resultBlock(toView(outcome, label), target.url), el("div", { className: "row" }, [again]), footer);
  });
}

void start();
