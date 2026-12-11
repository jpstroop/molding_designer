import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { dragChannel } from "../../../src/ui/drag/dragChannel";

describe("dragChannel", () => {
  it("holds what a drag began with until it ends", () => {
    const drag = dragChannel();
    expect(drag.current()).toBeUndefined();
    drag.begin({ kind: "palette", elementType: "bead" });
    expect(drag.current()).toEqual({ kind: "palette", elementType: "bead" });
    drag.begin({ kind: "sequence", side: "left", index: 1 });
    expect(drag.current()).toEqual({ kind: "sequence", side: "left", index: 1 });
    drag.end();
    expect(drag.current()).toBeUndefined();
  });

  it("keeps each channel's drag to itself", () => {
    const one = dragChannel();
    const two = dragChannel();
    one.begin({ kind: "palette", elementType: "cove" });
    expect(two.current()).toBeUndefined();
  });
});
