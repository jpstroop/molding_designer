import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { centerSource } from "../../../src/ui/drag/dragSource";

describe("centerSource", () => {
  it("puts a new element of a palette type on the center line", () => {
    expect(centerSource({ kind: "palette", elementType: "bead" })).toEqual({
      kind: "new",
      type: "bead",
    });
  });

  it("moves a card's element from its side to the center line", () => {
    expect(centerSource({ kind: "sequence", side: "right", index: 2 })).toEqual({
      kind: "side",
      side: "right",
      index: 2,
    });
  });
});
