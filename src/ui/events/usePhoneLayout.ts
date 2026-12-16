import { useMediaQuery } from "./useMediaQuery";

/** The media query for a window as narrow as a phone's, where the page is laid out for one. */
export const PHONE_WIDTH = "(max-width: 600px)";

/** True while the window is as narrow as a phone's, {@link PHONE_WIDTH}. */
export function usePhoneLayout(): boolean {
  return useMediaQuery(PHONE_WIDTH);
}
