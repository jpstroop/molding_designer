import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CutCheck } from "../../../src/core/cutcheck/assess";
import type { CutLevel } from "../../../src/core/cutcheck/assess";
import { cutSummary } from "../../../src/ui/planes/cutSummary";

function check(levels: ReadonlyArray<CutLevel>, globals = 0): CutCheck {
  return {
    elements: levels.map((level) => ({ level, notes: [], tools: [] })),
    global: Array.from({ length: globals }, () => ({ level: "warn" as const, text: "" })),
    tools: [],
  };
}

describe("cutSummary", () => {
  it("has nothing to check without elements", () => {
    expect(cutSummary(check([]), 0)).toEqual({ level: "ok", text: "Nothing to check." });
  });

  it("reports errors first, with the warnings left over", () => {
    expect(cutSummary(check(["err", "ok"]), 2).text).toBe(
      "1 element can’t be cut with standard planes.",
    );
    expect(cutSummary(check(["err", "err", "warn"], 1), 3)).toEqual({
      level: "err",
      text: "2 elements can’t be cut with standard planes; 2 more need attention.",
    });
  });

  it("counts warnings and global notes as compromises", () => {
    expect(cutSummary(check(["warn", "ok"]), 2)).toEqual({
      level: "warn",
      text: "Cuttable, with 1 compromise to review.",
    });
    expect(cutSummary(check(["warn"], 1), 1).text).toBe("Cuttable, with 2 compromises to review.");
  });

  it("is green when every element can be cut", () => {
    expect(cutSummary(check(["ok"]), 1)).toEqual({
      level: "ok",
      text: "Every element can be cut with standard planes.",
    });
  });
});
