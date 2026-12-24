import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import { DocumentError } from "dtaw-common";
import { PROFILE_APP } from "../../../src/ui/profiles/profileApp";
import { SAMPLE } from "../../../src/ui/state/sample";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { COVE } from "../../support/profiles";
import { QOB } from "../../support/profiles";

describe("PROFILE_APP", () => {
  it("names the designer's profiles, opens the sample and starts new profiles empty", () => {
    expect(PROFILE_APP.namespace).toBe("molding-designer");
    expect(PROFILE_APP.words).toEqual({ singular: "profile", plural: "profiles" });
    expect(PROFILE_APP.defaults).toBe(SAMPLE);
    expect(PROFILE_APP.blank).toEqual({ left: [], right: ONE_SIDED });
  });

  it("suggests a profile's code as its name, or New profile when it has none", () => {
    expect(PROFILE_APP.suggestName?.(QOB)).toBe("QOB");
    expect(PROFILE_APP.suggestName?.({ left: [], right: ONE_SIDED })).toBe("New profile");
  });

  it("writes and reads profile documents", () => {
    const text = PROFILE_APP.codec.serialize(COVE);
    expect(text).toBe(describeProfile(COVE).json);
    expect(PROFILE_APP.codec.parse(text)).toEqual(COVE);
    expect(() => PROFILE_APP.codec.parse("{")).toThrow(/JSON/);
  });

  it("writes and reads backups", () => {
    const entries = [
      { name: "Cove", saved: "2026-12-01T10:00:00.000Z", document: COVE },
      { name: "QOB", saved: "2026-12-02T10:00:00.000Z", document: QOB },
    ];
    const text = PROFILE_APP.backup.serialize(entries);
    expect(JSON.parse(text)).toMatchObject({ format: "molding-profiles", version: 1 });
    expect(PROFILE_APP.backup.parse(text)).toEqual(entries);
    expect(() => PROFILE_APP.backup.parse("[]")).toThrow(/A backup should be a JSON object/);
  });

  it("refuses an unreadable profile or backup with an error saving shows to the user", () => {
    expect(() => PROFILE_APP.codec.parse("{")).toThrow(DocumentError);
    expect(() => PROFILE_APP.backup.parse("[]")).toThrow(DocumentError);
  });
});
