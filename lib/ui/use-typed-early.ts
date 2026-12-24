import { useLayoutEffect, type RefObject } from "react";

/**
 * A slow phone shows the box before React is awake. Text typed in that gap sits in the box but not in React's state, and
 * the first update would wipe it. This hands it over as soon as the form wakes up, before anything else can redraw it.
 * `keep` must be a state setter (it never changes).
 */
export function useTypedEarly(ref: RefObject<HTMLInputElement | null>, keep: (text: string) => void) {
  useLayoutEffect(() => {
    if (ref.current?.value) keep(ref.current.value);
  }, [ref, keep]);
}
