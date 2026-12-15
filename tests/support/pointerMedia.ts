import { onTestFinished } from "vitest";

/** A stand-in pointer for the media queries: whether it is coarse, and how many listen. */
export interface PointerMedia {
  /** Makes the pointer coarse or fine, telling every listener. */
  readonly change: (coarse: boolean) => void;
  readonly listeners: () => number;
}

/**
 * Makes `(pointer: coarse)` match while `coarse`, for the rest of the test; any other query never
 * matches.
 */
export function pointerMedia(coarse: boolean): PointerMedia {
  const original = Object.getOwnPropertyDescriptor(window, "matchMedia");
  const listeners = new Set<EventListenerOrEventListenerObject>();
  let matches = coarse;
  Object.defineProperty(window, "matchMedia", {
    value: (
      query: string,
    ): Pick<MediaQueryList, "media" | "matches" | "addEventListener" | "removeEventListener"> => ({
      media: query,
      matches: query === "(pointer: coarse)" && matches,
      addEventListener: (_type: string, listener: EventListenerOrEventListenerObject): void => {
        listeners.add(listener);
      },
      removeEventListener: (_type: string, listener: EventListenerOrEventListenerObject): void => {
        listeners.delete(listener);
      },
    }),
    configurable: true,
  });
  onTestFinished(() => {
    if (original !== undefined) Object.defineProperty(window, "matchMedia", original);
  });
  return {
    change: (next): void => {
      matches = next;
      for (const listener of listeners) {
        if (typeof listener === "function") listener(new Event("change"));
        else listener.handleEvent(new Event("change"));
      }
    },
    listeners: () => listeners.size,
  };
}
