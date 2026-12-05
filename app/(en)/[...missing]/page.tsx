// Any address that matches no page: with two root layouts (English and /es) there's no single top-level 404,
// so this sends unknown English addresses to the site's own "Page not found" (app/(en)/not-found.tsx), status 404.
import { notFound } from "next/navigation";

export default function Missing(): never {
  notFound();
}
