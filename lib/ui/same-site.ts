// Other websites must not be able to use a visitor's browser to spend that visitor's daily checks and questions.
// Browsers put the calling page's address in Origin, and a page can't change it.
// No Origin (a command line, a test) is let through: the daily limits still apply to it.

const EXTENSION = /^chrome-extension:\/\/[a-p]{32}$/;

/** true = this request was sent by a page of another website. */
export function isFromAnotherSite(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin === null || EXTENSION.test(origin)) return false;
  try {
    const host = request.headers.get("host") ?? new URL(request.url).host;
    const page = new URL(origin);
    return !/^https?:$/.test(page.protocol) || page.host !== host;
  } catch {
    return true; // "null" (a sandboxed frame or a file) or not an address
  }
}
