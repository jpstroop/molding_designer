import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { drawnElements } from "../../../src/ui/drawing/drawnElements";
import { markOf } from "../../../src/ui/drawing/drawnElements";
import { viewport } from "../../../src/ui/drawing/viewport";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";

const right = { elements: START.map((e, i) => ({ ...e, id: 4 + i })), mirror: false };

function frameOf(
  profile: Parameters<typeof describeProfile>[0],
): ReturnType<typeof viewport>["frame"] {
  return viewport(describeProfile(profile).board, 100, false).frame;
}

describe("drawnElements", () => {
  it("draws a one-sided profile's elements, numbered and coded, all pressable", () => {
    const profile = { left: START, right: ONE_SIDED };
    const drawn = drawnElements(profile, frameOf(profile));
    expect(drawn.map((x) => [x.side, x.k, x.label, x.editable])).toEqual([
      ["left", 0, "1 F", true],
      ["left", 1, "2 R", true],
      ["left", 2, "3 F", true],
    ]);
    expect(drawn[1]?.e).toBe(START[1]);
    expect(drawn[1]?.d).toMatch(/^M/);
    expect(drawn[1]?.span.hi).toBeGreaterThan(drawn[1]?.span.lo ?? Infinity);
  });

  it("draws the right side, then the center element", () => {
    const profile = {
      left: START,
      right: { ...right, center: patchCenter(NO_CENTER, { type: "bead" }) },
    };
    const drawn = drawnElements(profile, frameOf(profile));
    expect(drawn.map((x) => `${x.side} ${x.label}`)).toEqual([
      "left 1 F",
      "left 2 R",
      "left 3 F",
      "right 1 F",
      "right 2 R",
      "right 3 F",
      "center ℄ B",
    ]);
    expect(drawn.every((x) => x.editable)).toBe(true);
  });

  it("draws a mirrored right side from the left, not pressable, with no center of no width", () => {
    const profile = { left: START, right: { ...ONE_SIDED, mirror: true } };
    const drawn = drawnElements(profile, frameOf(profile));
    expect(drawn.map((x) => [x.side, x.e.id, x.editable])).toEqual([
      ["left", 1, true],
      ["left", 2, true],
      ["left", 3, true],
      ["right", 1, false],
      ["right", 2, false],
      ["right", 3, false],
    ]);
  });
});

describe("markOf", () => {
  const profile = { left: START, right: { ...ONE_SIDED, mirror: true } };
  const drawn = drawnElements(profile, frameOf(profile));
  const left = drawn.find((x) => x.editable && x.e.id === 2);
  const copy = drawn.find((x) => !x.editable && x.e.id === 2);

  it("marks the element carried, with its mirrored copy, then the one held, then the selected", () => {
    const none = { selected: undefined, lifted: undefined, carried: undefined };
    expect(left && markOf(left, none)).toBeUndefined();
    expect(left && markOf(left, { ...none, selected: 2 })).toBe("selected");
    expect(left && markOf(left, { ...none, selected: 2, lifted: 2 })).toBe("lifted");
    expect(left && markOf(left, { selected: 2, lifted: 2, carried: 2 })).toBe("carried");
    expect(copy && markOf(copy, { ...none, selected: 2, lifted: 2 })).toBeUndefined();
    expect(copy && markOf(copy, { ...none, carried: 2 })).toBe("carried");
  });
});
