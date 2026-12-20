import type { Preferences } from "dtaw-common";
import { browserPreferences } from "dtaw-common";
import { localStorageArea } from "dtaw-common";
import { attempt } from "dtaw-common/core";
import { PROFILE_APP } from "./profileApp";

/** The session storage key that marks a visit as under way, so its later loads don't ask. */
export const VISIT_KEY = `${PROFILE_APP.namespace}-visit`;

/** The value stored under {@link VISIT_KEY} once a visit's first load has been made. */
export const VISIT_UNDER_WAY = "under way";

/** How a load of the page starts: whether it is the visit's first, and the preferences it uses. */
export interface VisitStart {
  /** Whether this is the first load of the visit, which asks what to open. */
  readonly first: boolean;
  /**
   * The browser's preferences, except that a first load remembers no open profile, so it starts
   * with the sample, untitled.
   */
  readonly preferences: Preferences;
}

/**
 * How this load of the page starts. A visit lasts as long as the browser's session storage for the
 * page, through reloads in the same tab; where session storage is blocked, every load is a first.
 */
export function visitStart(): VisitStart {
  const preferences = browserPreferences(localStorageArea, PROFILE_APP);
  const first =
    attempt(() => window.sessionStorage.getItem(VISIT_KEY), DOMException) !== VISIT_UNDER_WAY;
  return { first, preferences: first ? { ...preferences, openId: () => undefined } : preferences };
}

/** Marks the visit as under way, so its later loads don't ask; blocked session storage can't. */
export function markVisit(): void {
  attempt(() => {
    window.sessionStorage.setItem(VISIT_KEY, VISIT_UNDER_WAY);
  }, DOMException);
}
