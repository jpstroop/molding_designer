import { attempt } from "../../core/attempt";
import type { CollectionEntry } from "../../core/schema/collection";
import { parseCollection } from "../../core/schema/collection";
import { serializeCollection } from "../../core/schema/collection";
import { DocumentError } from "../../core/schema/fields";
import type { ProfileDescription } from "./profileDocument";
import { describeProfile } from "./profileDocument";
import { profileSides } from "./profileDocument";
import { readProfile } from "./profileDocument";
import type { ProfileListing } from "./profileStore";
import type { ProfileStore } from "./profileStore";
import { uniqueName } from "./uniqueName";
import { plural } from "../plural";

/** The names of the profiles an import added and of those it skipped as already saved. */
export interface ImportReport {
  readonly added: ReadonlyArray<string>;
  readonly skipped: ReadonlyArray<string>;
}

/** The name an export of every saved profile is downloaded under. */
export const COLLECTION_FILE_NAME = "molding-profiles.json";

interface Saved extends ProfileListing {
  readonly text: string;
}

const NAMED_UP_TO = 3;

const LIST = new Intl.ListFormat("en", { style: "long", type: "conjunction" });

function sameKey(name: string, text: string): string {
  return JSON.stringify([name, text]);
}

async function everySaved(store: ProfileStore): Promise<ReadonlyArray<Saved>> {
  const listed = await store.list();
  return Promise.all(
    listed.map(async (listing) => ({ ...listing, text: await store.load(listing.id) })),
  );
}

function described(name: string, text: string): ProfileDescription {
  const sides = attempt(() => readProfile(text), DocumentError);
  if (sides instanceof DocumentError) {
    throw new DocumentError(`“${name}” can’t be read: ${sides.message}`);
  }
  return describeProfile(sides);
}

/**
 * A saved profile as a file's text, written afresh so it is in the current version and names its
 * schema. Throws a {@link DocumentError} naming the profile when it can't be read.
 */
export async function exportProfile(store: ProfileStore, listing: ProfileListing): Promise<string> {
  return described(listing.name, await store.load(listing.id)).json;
}

/**
 * Every saved profile as one file's text, the most recently changed first. Throws a
 * {@link DocumentError} naming a saved profile that can't be read.
 */
export async function exportProfiles(store: ProfileStore): Promise<string> {
  const entries = (await everySaved(store)).map(({ name, updated, text }): CollectionEntry => ({
    name,
    saved: updated,
    document: described(name, text).document,
  }));
  return serializeCollection(entries);
}

/** The saved profile with this name and document text, or undefined when there is none. */
export async function findSaved(
  store: ProfileStore,
  name: string,
  text: string,
): Promise<ProfileListing | undefined> {
  return (await everySaved(store)).find((saved) => saved.name === name && saved.text === text);
}

/**
 * Adds each profile in a file of several to the store, keeping when it last changed, and skips
 * one with the same name and document as a profile already saved. A profile whose name is taken
 * by a different one gets a number after its name. Nothing is added from a file that can't be
 * read: it throws a {@link DocumentError} naming the field at fault.
 */
export async function importProfiles(store: ProfileStore, source: string): Promise<ImportReport> {
  const entries = parseCollection(source);
  const everything = await everySaved(store);
  const saved = new Set(everything.map(({ name, text }) => sameKey(name, text)));
  const taken = everything.map(({ name }) => name);
  const added: Array<string> = [];
  const skipped: Array<string> = [];
  for (const { name, saved: updated, document } of entries) {
    const text = describeProfile(profileSides(document)).json;
    if (saved.has(sameKey(name, text))) {
      skipped.push(name);
      continue;
    }
    const unique = uniqueName(name, taken);
    await store.save({ name: unique, text, updated });
    saved.add(sameKey(unique, text));
    taken.push(unique);
    added.push(unique);
  }
  return { added, skipped };
}

function names(list: ReadonlyArray<string>): string {
  return LIST.format(list.map((name) => `“${name}”`));
}

function count(list: ReadonlyArray<string>): string {
  return plural(list.length, "profile");
}

/**
 * What an import did, in a sentence or two, naming the profiles added and skipped, or only
 * counting them when there are more than three.
 */
export function importMessage({ added, skipped }: ImportReport): string {
  if (added.length === 0 && skipped.length === 0) return "The file holds no profiles.";
  const addedText =
    added.length > NAMED_UP_TO
      ? `Added ${count(added)}.`
      : `Added ${count(added)}: ${names(added)}.`;
  const skippedText =
    skipped.length > NAMED_UP_TO
      ? `Skipped ${skipped.length} already saved.`
      : `Skipped ${count(skipped)} already saved: ${names(skipped)}.`;
  return [
    added.length === 0 ? "No profiles added." : addedText,
    ...(skipped.length === 0 ? [] : [skippedText]),
  ].join(" ");
}
