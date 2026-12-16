import { useMediaQuery } from "./useMediaQuery";

/** The media query for a coarse main pointer, such as a finger. */
export const COARSE_POINTER = "(pointer: coarse)";

/** True while the main pointer is coarse, such as a finger, and false for a mouse or pen. */
export function useCoarsePointer(): boolean {
  return useMediaQuery(COARSE_POINTER);
}
