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

  it("numbers a taken numbered name from its base", () => {
    expect(uniqueName("Box (2)", ["Box", "Box (2)"])).toBe("Box (3)");
    expect(uniqueName("Box (2)", ["Box (2)"])).toBe("Box (3)");
    expect(uniqueName("Box (5)", ["Box", "Box (5)"])).toBe("Box (2)");
    expect(uniqueName("Box (2)", ["Box"])).toBe("Box (2)");
    expect(uniqueName("Box (two)", ["Box (two)"])).toBe("Box (two) (2)");
    expect(uniqueName("(2)", ["(2)"])).toBe("(2) (2)");
  });
});
