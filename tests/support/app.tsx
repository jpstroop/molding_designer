import type { BoundFunctions } from "@testing-library/react";
import type { queries } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { browserStore } from "dtaw-common";
import { localStorageArea } from "dtaw-common";
import { App } from "../../src/ui/App";
import { PROFILE_APP } from "../../src/ui/profiles/profileApp";
import { markVisit } from "../../src/ui/profiles/visit";
import { visitStart } from "../../src/ui/profiles/visit";

/** The open profile's systematic name, as shown. */
export function name(): string | null {
  return document.querySelector(".profile-summary .title-text")?.textContent ?? null;
}

/** The selected element's card. */
export function selectedCard(): HTMLElement | null {
  return screen.queryByRole("article", { current: true });
}

/** The names of the elements' cards, in order. */
export function titles(): ReadonlyArray<string> {
  return screen.getAllByRole("article").map((a) => a.getAttribute("aria-label") ?? "");
}

/** The name of the profile the designer starts with. */
export const SAMPLE_NAME = "FILLET and REVERSE OGEE with FILLET (FRF)";

/** The saved profiles in the page's storage. */
export const store = browserStore(localStorageArea, PROFILE_APP);

/** Saves a profile and leaves it open, as after an earlier load in the same visit. */
export async function keep(saved: string, text: string): Promise<void> {
  const record = await store.save({ name: saved, text });
  markVisit();
  visitStart().preferences.setOpenId(record.id);
}

/** A profile file's text, with an element of each type in `elements`. */
export function profileText(elements: ReadonlyArray<string>): string {
  return JSON.stringify({
    format: "molding-profile",
    version: 3,
    elements: elements.map((type) => ({ type })),
  });
}

/** The title in the header, which holds the open profile's name and save status. */
export function header(): HTMLElement {
  const found = document.querySelector(".dtaw-header-title");
  if (!(found instanceof HTMLElement)) throw new Error("No header title.");
  return found;
}

/** Queries within the profile tools. */
export function tools(): BoundFunctions<typeof queries> {
  return within(screen.getByRole("region", { name: "Profile tools" }));
}

/** The save status in the header. */
export function status(): string | null {
  return within(header()).getByRole("status").textContent;
}

/** Whether there is a change to undo. */
export function undoable(): boolean {
  return !screen.getByRole<HTMLButtonElement>("button", { name: "Undo" }).disabled;
}

/** Renders the app and waits for its profile tools. */
export async function ready(): Promise<void> {
  render(<App />);
  await screen.findByRole("region", { name: "Profile tools" });
}
