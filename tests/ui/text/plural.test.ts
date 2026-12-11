import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { plural } from "../../../src/ui/text/plural";

describe("plural", () => {
  it("counts a noun, adding s unless told otherwise", () => {
    expect(plural(1, "curve")).toBe("1 curve");
    expect(plural(3, "curve")).toBe("3 curves");
    expect(plural(0, "compromise", "compromises")).toBe("0 compromises");
  });
});
