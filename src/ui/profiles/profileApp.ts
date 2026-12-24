import type { DesignApp } from "dtaw-common";
import { parseCollection } from "../../core/document/collection";
import { serializeCollection } from "../../core/document/collection";
import { ONE_SIDED } from "../../core/sides";
import { SAMPLE } from "../state/sample";
import type { ProfileSides } from "../state/profileDescription";
import { describeProfile } from "../state/profileDescription";
import { profileSides } from "../state/profileDescription";
import { readProfile } from "../state/profileDescription";

/**
 * The designer as saving sees it: its profiles, kept under `molding-designer` keys in the browser,
 * written and read as profile documents and backed up as a profiles file. It opens with the
 * sample, New starts an empty profile, and an untitled profile is first saved under its code.
 */
export const PROFILE_APP: DesignApp<ProfileSides> = {
  namespace: "molding-designer",
  words: { singular: "profile", plural: "profiles" },
  codec: { serialize: (profile) => describeProfile(profile).json, parse: readProfile },
  backup: {
    serialize: (entries) =>
      serializeCollection(
        entries.map(({ name, saved, document }) => ({
          name,
          saved,
          document: describeProfile(document).document,
        })),
      ),
    parse: (text) =>
      parseCollection(text).map(({ name, saved, document }) => ({
        name,
        saved,
        document: profileSides(document),
      })),
  },
  defaults: SAMPLE,
  blank: { left: [], right: ONE_SIDED },
  suggestName: (profile) => describeProfile(profile).defaultName,
};
