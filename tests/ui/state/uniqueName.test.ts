import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { uniqueName } from "../../../src/ui/state/uniqueName";

describe("uniqueName", () => {
  it("keeps a free name and numbers a taken one", () => {
    expect(uniqueName("Box", [])).toBe("Box");
    expect(uniqueName("Box", ["Box"])).toBe("Box (2)");
    expect(uniqueName("Box", ["Box", "Box (2)", "Box (3)"])).toBe("Box (4)");
  });
});
