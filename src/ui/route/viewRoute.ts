import { useMemo } from "react";
import { useSyncExternalStore } from "react";
import type { AboutSection } from "../about/aboutSection";
import { isAboutSection } from "../about/aboutSection";
import { sectionId } from "../about/aboutSection";

/**
 * What the designer shows in place of its workspace: the designer itself, Help, or the About page
 * at a section. Each has its own address in the page's hash, so it can be linked to and reloaded.
 */
export type ViewRoute =
  | { readonly view: "designer" }
  | { readonly view: "help" }
  | { readonly view: "about"; readonly section: AboutSection };

/** The designer's own view, at any hash that names no other view. */
export const DESIGNER: ViewRoute = { view: "designer" };

const HELP_HASH = "#help";
const ABOUT_HASH = "#about";
const ABOUT_PREFIX = `${ABOUT_HASH}-`;

/** The key in the history entry of a view that was opened from the designer. */
const OPENED = "moldingDesignerView";

/**
 * The view a `hash` names: `#help`, `#about`, or `#about-` and a section's name. Any other hash,
 * such as a footnote's anchor, is the designer's.
 */
export function routeOf(hash: string): ViewRoute {
  if (hash === HELP_HASH) return { view: "help" };
  if (hash === ABOUT_HASH) return { view: "about", section: "intro" };
  if (!hash.startsWith(ABOUT_PREFIX)) return DESIGNER;
  const section = hash.slice(ABOUT_PREFIX.length);
  return isAboutSection(section) ? { view: "about", section } : DESIGNER;
}

/** The hash of a view: empty for the designer, and `#about` for the About page's start. */
export function hashOf(route: ViewRoute): string {
  switch (route.view) {
    case "designer":
      return "";
    case "help":
      return HELP_HASH;
    case "about":
      return route.section === "intro" ? ABOUT_HASH : `#${sectionId(route.section)}`;
  }
}

const listeners = new Set<() => void>();
let opener: HTMLElement | undefined;

function notify(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("hashchange", listener);
  window.addEventListener("popstate", listener);
  return (): void => {
    listeners.delete(listener);
    window.removeEventListener("hashchange", listener);
    window.removeEventListener("popstate", listener);
  };
}

function currentHash(): string {
  return window.location.hash;
}

function addressOf(route: ViewRoute): string {
  return `${window.location.pathname}${window.location.search}${hashOf(route)}`;
}

function openedFromDesigner(state: unknown): boolean {
  return typeof state === "object" && state !== null && OPENED in state && state[OPENED] === true;
}

/** The view the page's address names, following every change to it. */
export function useViewRoute(): ViewRoute {
  const hash = useSyncExternalStore(subscribe, currentHash);
  return useMemo(() => routeOf(hash), [hash]);
}

/**
 * Shows `route`. From the designer it adds a history entry, so the browser's Back button returns
 * to the designer, and remembers the control to return the focus to: `from`, or else the focused
 * one. From one view to another, or to a section of the same one, it replaces the entry, so Back
 * still goes to the designer.
 */
export function goTo(route: ViewRoute, from?: HTMLElement): void {
  if (routeOf(currentHash()).view === "designer") {
    const focused = document.activeElement;
    opener = from ?? (focused instanceof HTMLElement ? focused : undefined);
    window.history.pushState({ [OPENED]: true }, "", addressOf(route));
  } else {
    window.history.replaceState(window.history.state, "", addressOf(route));
  }
  notify();
}

/**
 * Goes back to the designer: back through history when the view was opened from it, or else,
 * for a view the page was loaded on, by taking the view out of the address.
 */
export function leaveView(): void {
  if (openedFromDesigner(window.history.state)) {
    window.history.back();
    return;
  }
  window.history.replaceState(window.history.state, "", addressOf(DESIGNER));
  notify();
}

/** The control a view was opened from, once, if it is still on the page; then none. */
export function takeOpener(): HTMLElement | undefined {
  const was = opener;
  opener = undefined;
  return was?.isConnected === true ? was : undefined;
}
