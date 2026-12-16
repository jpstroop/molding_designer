import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { JSX } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { COARSE_POINTER } from "../../../src/ui/events/useCoarsePointer";
import { useCoarsePointer } from "../../../src/ui/events/useCoarsePointer";
import { mediaQuery } from "../../support/mediaQuery";

function Pointer(): JSX.Element {
  return <p>{useCoarsePointer() ? "coarse" : "fine"}</p>;
}

describe("useCoarsePointer", () => {
  it("is false for a fine pointer", () => {
    render(<Pointer />);
    expect(screen.getByText("fine")).toBeDefined();
  });

  it("is true for a coarse pointer", () => {
    expect(COARSE_POINTER).toBe("(pointer: coarse)");
    mediaQuery(COARSE_POINTER, true);
    render(<Pointer />);
    expect(screen.getByText("coarse")).toBeDefined();
  });
});
