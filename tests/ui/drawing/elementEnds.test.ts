import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { buildProfile } from "../../../src/core/geometry/build";
import { elementEnds } from "../../../src/ui/drawing/elementEnds";

describe("elementEnds", () => {
  it("marks each element's ends once, where neighbours meet", () => {
    const fbf = buildProfile(
      createElements([{ type: "fillet" }, { type: "bead" }, { type: "fillet" }]),
    );
    expect(elementEnds(fbf)).toHaveLength(4);
  });

  it("marks only the outer ends of an astragal, whose fillets belong to it", () => {
    expect(elementEnds(buildProfile(createElements([{ type: "astragal" }])))).toHaveLength(2);
  });

  it("marks both ends of a step's wall", () => {
    const stepped = buildProfile(
      createElements([{ type: "fillet" }, { type: "fillet", step: 0.125 }]),
    );
    expect(elementEnds(stepped)).toHaveLength(4);
  });

  it("has nothing to mark for an empty profile", () => {
    expect(elementEnds(buildProfile([]))).toEqual([]);
  });
});
