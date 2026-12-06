import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { StoreError } from "../../../src/ui/state/profileStore";

describe("StoreError", () => {
  it("carries its message under its own name", () => {
    const error = new StoreError("full");
    expect(error.message).toBe("full");
    expect(error.name).toBe("StoreError");
    expect(error).toBeInstanceOf(Error);
  });
});
