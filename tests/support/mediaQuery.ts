import { onTestFinished } from "vitest";

/** A stand-in media query: whether it matches, and how many listen. */
export interface MediaStub {
  /** Makes the query match or not, telling every listener. */
  readonly change: (matches: boolean) => void;
  readonly listeners: () => number;
}

/** Makes `query` match while `matches`, for the rest of the test; any other query never matches. */
export function mediaQuery(query: string, matches: boolean): MediaStub {
  const original = Object.getOwnPropertyDescriptor(window, "matchMedia");
  const listeners = new Set<EventListenerOrEventListenerObject>();
  let matching = matches;
  Object.defineProperty(window, "matchMedia", {
    value: (
      asked: string,
    ): Pick<MediaQueryList, "media" | "matches" | "addEventListener" | "removeEventListener"> => ({
      media: asked,
      matches: asked === query && matching,
      addEventListener: (_type: string, listener: EventListenerOrEventListenerObject): void => {
        if (asked === query) listeners.add(listener);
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
      matching = next;
      for (const listener of listeners) {
        if (typeof listener === "function") listener(new Event("change"));
        else listener.handleEvent(new Event("change"));
      }
    },
    listeners: () => listeners.size,
  };
}
