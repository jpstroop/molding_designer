import type { JSX } from "react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { useTextMeasure } from "../../../src/ui/export/useTextMeasure";
import { WIDE_FONT } from "../../support/canvas";

function Measured(): JSX.Element {
  const { measure, templateRef } = useTextMeasure();
  return (
    <section ref={templateRef} aria-label="Template">
      {measure?.cell("Width").toFixed(4)}
    </section>
  );
}

function template(): HTMLElement {
  return screen.getByRole("region", { name: "Template" });
}

describe("useTextMeasure", () => {
  it("measures once the template is on the page", () => {
    render(<Measured />);
    expect(template().textContent).toBe("0.3125");
  });

  it("measures again before the page prints, in the font the template has by then", () => {
    render(<Measured />);
    template().style.fontFamily = WIDE_FONT;
    expect(template().textContent).toBe("0.3125");
    window.dispatchEvent(new Event("beforeprint"));
    expect(template().textContent).toBe("0.6250");
  });

  it("stops listening for prints once the template is gone", () => {
    const { unmount } = render(<Measured />);
    const added = vi.spyOn(window, "getComputedStyle");
    unmount();
    window.dispatchEvent(new Event("beforeprint"));
    expect(added).not.toHaveBeenCalled();
    added.mockRestore();
  });
});
