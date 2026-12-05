// /es/accuracy: the Spanish method page, at its accuracy test. A plain 308, no page.

export function GET(): Response {
  return new Response(null, { status: 308, headers: { Location: "/es/method#accuracy" } });
}
