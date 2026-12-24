// The starter notebook (Python + pandas), from notebooks/starter.ipynb.
import { starterNotebook } from "@/lib/ui/starter";

export function GET(): Response {
  return new Response(starterNotebook(), {
    headers: {
      "Content-Type": "application/x-ipynb+json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="by-the-book-starter.ipynb"',
    },
  });
}
