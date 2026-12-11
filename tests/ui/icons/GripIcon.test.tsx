import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { GripIcon } from "../../../src/ui/icons/GripIcon";

describe("GripIcon", () => {
  it("draws six dots, hidden from assistive technology", () => {
    const { container } = render(<GripIcon />);
    const svg = container.querySelector("svg.grip-icon");
    expect(svg?.getAttribute("aria-hidden")).toBe("true");
    expect(svg?.querySelector("path")?.getAttribute("d")?.match(/M/g)).toHaveLength(6);
  });
});
