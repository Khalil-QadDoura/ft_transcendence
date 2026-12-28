import { useCallback, useSyncExternalStore } from "react";

// Dynamic mode changes its frame at 768px, the same width as Tailwind's md breakpoint:
// below it a bottom tab bar and one column; from it up a tab rail on the inline-start
// side, multi-column content and two-pane chats. Grids and the 9:16 video use md: classes;
// this hook is only for the few places where the element tree itself differs.
export const WIDE_QUERY = "(min-width: 768px)";
/** From 1024px (Tailwind's lg) the jobs tab shows the list and the map side by side. */
export const SPLIT_QUERY = "(min-width: 1024px)";

function media(query: string) {
  return typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
    ? window.matchMedia(query)
    : null;
}

/** True while the media query matches. Without matchMedia (old browsers, jsdom) false. */
export function useMedia(query: string) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = media(query);
      list?.addEventListener?.("change", onChange);
      return () => list?.removeEventListener?.("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => media(query)?.matches ?? false,
    () => false,
  );
}

/** True at 768px and wider. */
export function useWide() {
  return useMedia(WIDE_QUERY);
}
