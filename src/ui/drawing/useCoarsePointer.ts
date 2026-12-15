import { useSyncExternalStore } from "react";

const COARSE = "(pointer: coarse)";

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(COARSE);
  query.addEventListener("change", onChange);
  return () => {
    query.removeEventListener("change", onChange);
  };
}

function coarse(): boolean {
  return window.matchMedia(COARSE).matches;
}

/** True while the main pointer is coarse, such as a finger, and false for a mouse or pen. */
export function useCoarsePointer(): boolean {
  return useSyncExternalStore(subscribe, coarse);
}
