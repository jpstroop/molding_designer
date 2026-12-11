import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import { SAMPLE } from "../../../src/ui/state/sample";
import { START } from "../../../src/ui/state/sample";

describe("SAMPLE", () => {
  it("is FILLET, REVERSE OGEE and FILLET, all dropped, on one side", () => {
    expect(START.map((e) => [e.type, e.w, e.h, e.step])).toEqual([
      ["fillet", 0.1875, START[0]?.h, -0.0625],
      ["reverseOgee", 0.75, 0.5, -0.0625],
      ["fillet", 0.1875, START[2]?.h, -0.0625],
    ]);
    expect(SAMPLE).toEqual({ left: START, right: ONE_SIDED });
  });
});
