import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { MoldingDesigner } from "../src/index";

describe("MoldingDesigner", () => {
  it("mounts the designer", () => {
    render(<MoldingDesigner />);
    expect(screen.getByRole("heading", { name: "Molding Profile Designer" })).toBeTruthy();
  });
});
