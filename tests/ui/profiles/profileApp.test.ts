import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import { DocumentError as ShownDocumentError } from "dtaw-storage";
import { DocumentError } from "../../../src/core/document/documentError";
import { PROFILE_APP } from "../../../src/ui/profiles/profileApp";
import { shown } from "../../../src/ui/profiles/profileApp";
import { SAMPLE } from "../../../src/ui/state/designer";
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
});

function thrown(run: () => unknown): unknown {
  try {
    run();
  } catch (err) {
    return err;
  }
  throw new Error("Nothing was thrown.");
}

describe("shown", () => {
  it("passes a reading through", () => {
    expect(shown((text) => text.length)("abc")).toBe(3);
  });

  it("rethrows a document error as saving's, with the same message and the original as cause", () => {
    const original = new DocumentError("Not a profile.");
    const err = thrown(() =>
      shown(() => {
        throw original;
      })(""),
    );
    expect(err).toBeInstanceOf(ShownDocumentError);
    expect(err).toMatchObject({ message: "Not a profile.", cause: original });
  });

  it("lets any other error through as it is", () => {
    const bug = new TypeError("a bug");
    expect(
      thrown(() =>
        shown(() => {
          throw bug;
        })(""),
      ),
    ).toBe(bug);
  });

  it("shows the profile and backup readers' errors to the user", () => {
    for (const err of [
      thrown(() => PROFILE_APP.codec.parse("{")),
      thrown(() => PROFILE_APP.backup.parse("[]")),
    ]) {
      expect(err instanceof ShownDocumentError && err.cause instanceof DocumentError).toBe(true);
    }
  });
});
