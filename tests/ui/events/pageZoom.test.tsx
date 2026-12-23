import { screen } from "@testing-library/react";
import { render } from "@testing-library/react";
import type { JSX } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { pageZoomed } from "../../../src/ui/events/pageZoom";
import { usePageZoomed } from "../../../src/ui/events/pageZoom";
import { visualViewport } from "../../support/touches";

describe("pageZoomed", () => {
  it("is true only while the page itself is zoomed in", () => {
    expect(pageZoomed()).toBe(false);
    const page = visualViewport(1);
    expect(pageZoomed()).toBe(false);
    page.zoom(1.0001);
    expect(pageZoomed()).toBe(false);
    page.zoom(1.5);
    expect(pageZoomed()).toBe(true);
  });
});

function Zoom(): JSX.Element {
  return <output>{usePageZoomed() ? "zoomed" : "not zoomed"}</output>;
}

describe("usePageZoomed", () => {
  it("follows the page as it is zoomed in and out", () => {
    const page = visualViewport(1);
    render(<Zoom />);
    expect(screen.getByRole("status").textContent).toBe("not zoomed");
    page.zoom(2);
    expect(screen.getByRole("status").textContent).toBe("zoomed");
    page.zoom(1);
    expect(screen.getByRole("status").textContent).toBe("not zoomed");
  });

  it("takes the page as not zoomed where the browser can't tell", () => {
    render(<Zoom />).unmount();
    render(<Zoom />);
    expect(screen.getByRole("status").textContent).toBe("not zoomed");
  });
});
