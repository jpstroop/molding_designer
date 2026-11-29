import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DEFAULT_KIT } from "../../../src/core/cutcheck/kit";
import { hrRadius } from "../../../src/core/cutcheck/kit";
import { parseStoredKit } from "../../../src/core/cutcheck/kit";

describe("hrRadius", () => {
  it("is n/16″ to No. 12, then 1/8″ per number", () => {
    expect(hrRadius(2)).toBe(0.125);
    expect(hrRadius(12)).toBe(0.75);
    expect(hrRadius(14)).toBe(1);
    expect(hrRadius(16)).toBe(1.25);
    expect(hrRadius(18)).toBe(1.5);
  });
});

describe("parseStoredKit", () => {
  it("falls back to the default kit", () => {
    expect(parseStoredKit(null)).toBe(DEFAULT_KIT);
    expect(parseStoredKit("not json")).toBe(DEFAULT_KIT);
    expect(parseStoredKit("[1, 2]")).toBe(DEFAULT_KIT);
    expect(parseStoredKit('{"hr": "all"}')).toBe(DEFAULT_KIT);
    expect(parseStoredKit('{"hr": [2, "x"]}')).toBe(DEFAULT_KIT);
  });

  it("reads a saved kit, defaulting malformed fields", () => {
    expect(
      parseStoredKit('{"hr": [4, 2], "beads": [0.25], "snipes": "one", "rabbets": false}'),
    ).toEqual({
      hr: [4, 2],
      beads: [0.25],
      snipes: "one",
      rabbets: false,
    });
    expect(parseStoredKit('{"hr": [], "beads": "x", "snipes": "three", "rabbets": 1}')).toEqual({
      ...DEFAULT_KIT,
      hr: [],
    });
  });
});
