import type { DesignApp } from "dtaw-storage";
import { DocumentError as ShownDocumentError } from "dtaw-storage";
import { parseCollection } from "../../core/document/collection";
import { serializeCollection } from "../../core/document/collection";
import { DocumentError } from "../../core/document/documentError";
import { ONE_SIDED } from "../../core/sides";
import { SAMPLE } from "../state/designer";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { profileSides } from "../state/profileDescription";
import { readProfile } from "../state/profileDescription";

/**
 * A reader whose document errors reach saving as its own `DocumentError`, with the same message
 * and the core's error as the cause, so they are shown to the user; anything else is let through.
 */
export function shown<T>(read: (text: string) => T): (text: string) => T {
  return (text) => {
    try {
      return read(text);
    } catch (err) {
      if (err instanceof DocumentError) throw new ShownDocumentError(err.message, { cause: err });
      throw err;
    }
  };
}

/**
 * The designer as saving sees it: its profiles, kept under `molding-designer` keys in the browser,
 * written and read as profile documents and backed up as a profiles file. It opens with the
 * sample, New starts an empty profile, and an untitled profile is first saved under its code.
 */
export const PROFILE_APP: DesignApp<ProfileSides> = {
  namespace: "molding-designer",
  words: { singular: "profile", plural: "profiles" },
  codec: { serialize: (profile) => describeProfile(profile).json, parse: shown(readProfile) },
  backup: {
    serialize: (entries) =>
      serializeCollection(
        entries.map(({ name, saved, document }) => ({
          name,
          saved,
          document: describeProfile(document).document,
        })),
      ),
    parse: shown((text) =>
      parseCollection(text).map(({ name, saved, document }) => ({
        name,
        saved,
        document: profileSides(document),
      })),
    ),
  },
  defaults: SAMPLE,
  blank: { left: [], right: ONE_SIDED },
  suggestName: (profile) => describeProfile(profile).defaultName,
};
