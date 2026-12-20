import type { Preferences } from "dtaw-common";
import { browserPreferences } from "dtaw-common";
import { localStorageArea } from "dtaw-common";
import { attempt } from "dtaw-common/core";
import { PROFILE_APP } from "./profileApp";

/** The session storage key that marks a visit as under way, so its later loads don't ask. */
export const VISIT_KEY = `${PROFILE_APP.namespace}-visit`;

/** The value stored under {@link VISIT_KEY} once a visit's first load has been made. */
export const VISIT_UNDER_WAY = "under way";

/**
 * The session storage key of the id of the profile open in this tab, so each tab reopens its own
 * profile on reloading and opening the page in another tab leaves it alone.
 */
export const OPEN_KEY = `${PROFILE_APP.namespace}-open`;

/** How a load of the page starts: whether it is the visit's first, and the preferences it uses. */
export interface VisitStart {
  /** Whether this is the first load of the visit, which asks what to open. */
  readonly first: boolean;
  /**
   * The browser's preferences, except that the open profile is remembered for this tab only, in
   * session storage, and a first load remembers none, so it starts with the sample, untitled.
   * Where session storage is blocked, no open profile is remembered.
   */
  readonly preferences: Preferences;
}

function rememberedOpen(): string | undefined {
  const id = attempt(() => window.sessionStorage.getItem(OPEN_KEY), DOMException);
  return typeof id === "string" ? id : undefined;
}

function rememberOpen(id: string | undefined): void {
  attempt(() => {
    if (id === undefined) window.sessionStorage.removeItem(OPEN_KEY);
    else window.sessionStorage.setItem(OPEN_KEY, id);
  }, DOMException);
}

/**
 * How this load of the page starts. A visit lasts as long as the browser's session storage for the
 * page, through reloads in the same tab; where session storage is blocked, every load is a first.
 */
export function visitStart(): VisitStart {
  const first =
    attempt(() => window.sessionStorage.getItem(VISIT_KEY), DOMException) !== VISIT_UNDER_WAY;
  return {
    first,
    preferences: {
      ...browserPreferences(localStorageArea, PROFILE_APP),
      openId: first ? (): undefined => undefined : rememberedOpen,
      setOpenId: rememberOpen,
    },
  };
}

/** Marks the visit as under way, so its later loads don't ask; blocked session storage can't. */
export function markVisit(): void {
  attempt(() => {
    window.sessionStorage.setItem(VISIT_KEY, VISIT_UNDER_WAY);
  }, DOMException);
}
