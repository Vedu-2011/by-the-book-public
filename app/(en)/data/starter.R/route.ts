// The starter script in base R, from scripts/starter.R.
import { starterR } from "@/lib/ui/starter";

export function GET(): Response {
  return new Response(starterR(), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": 'attachment; filename="by-the-book-starter.R"',
    },
  });
}
