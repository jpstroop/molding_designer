import { useSyncExternalStore } from "react";

/** The page's scale above which it counts as zoomed in, clear of what rounding leaves of 1. */
const ZOOMED_IN = 1.01;

/** True while the page itself is zoomed in, as a pinch on it does. */
export function pageZoomed(): boolean {
  return (window.visualViewport?.scale ?? 1) > ZOOMED_IN;
}

function subscribe(onChange: () => void): () => void {
  const following = new AbortController();
  window.visualViewport?.addEventListener("resize", onChange, { signal: following.signal });
  return () => {
    following.abort();
  };
}

/** {@link pageZoomed}, following the page as it is zoomed in and out. */
export function usePageZoomed(): boolean {
  return useSyncExternalStore(subscribe, pageZoomed);
}
