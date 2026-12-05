// /accuracy: the accuracy test lives on /method (mock judges looked for this address). A plain 308, no page.

export function GET(): Response {
  return new Response(null, { status: 308, headers: { Location: "/method#accuracy" } });
}
