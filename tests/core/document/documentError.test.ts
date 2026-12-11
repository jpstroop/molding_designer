import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DocumentError } from "../../../src/core/document/documentError";

describe("DocumentError", () => {
  it("is an Error named for what it is, with the message for the user", () => {
    const err = new DocumentError("Not a molding profile.");
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe("DocumentError");
    expect(err.message).toBe("Not a molding profile.");
  });
});
