// /ca: people type the state's short name like /il, /mn and /ok. California's view is the map, so send them there.
import { redirect } from "next/navigation";

export default function CaliforniaPage(): never {
  redirect("/map");
}
