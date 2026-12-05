// /es/ca: the Spanish California view is the Spanish map.
import { redirect } from "next/navigation";

export default function SpanishCaliforniaPage(): never {
  redirect("/es/map");
}
