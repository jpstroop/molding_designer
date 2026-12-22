import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { faceStopOf } from "../../../src/ui/state/faceStop";
import { stoppedFields } from "../../../src/ui/state/faceStop";

describe("faceStopOf", () => {
  it("names the element and the fields a change was stopped in", () => {
    expect(faceStopOf(undefined, 2, { w: 1, h: 1 })).toEqual({ id: 2, fields: ["w", "h"] });
  });

  it("keeps the last stop when it is the same one", () => {
    const last = { id: 2, fields: ["w"] };
    expect(faceStopOf(last, 2, { w: 3 })).toBe(last);
    expect(faceStopOf(last, 2, { h: 3 })).toEqual({ id: 2, fields: ["h"] });
    expect(faceStopOf(last, 2, { w: 3, h: 3 })).toEqual({ id: 2, fields: ["w", "h"] });
    expect(faceStopOf(last, 1, { w: 3 })).toEqual({ id: 1, fields: ["w"] });
  });
});

describe("stoppedFields", () => {
  it("lists the fields of the stopped element only", () => {
    const stop = { id: 2, fields: ["step"] };
    expect(stoppedFields(stop, 2)).toEqual(["step"]);
    expect(stoppedFields(stop, 1)).toEqual([]);
    expect(stoppedFields(undefined, 1)).toEqual([]);
  });
});
