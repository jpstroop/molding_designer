import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { codeVariants } from "../../../src/core/naming/codes";
import type { ElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { PrintTemplate } from "../../../src/ui/export/PrintTemplate";
import { START } from "../../../src/ui/state/designer";

function template(inputs: ReadonlyArray<ElementInput> | undefined): HTMLElement {
  const els = inputs === undefined ? START : createElements(inputs);
  const analysis = analyze(els, DEFAULT_NAMING_OPTIONS);
  render(
    <PrintTemplate
      els={els}
      analysis={analysis}
      codes={codeVariants(els, DEFAULT_NAMING_OPTIONS, analysis)}
    />,
  );
  return screen.getByRole("region", { name: "Printable template" });
}

describe("PrintTemplate", () => {
  it("shows the name, code, measures, calibration bar and element table", () => {
    const t = template(undefined);
    expect(t.querySelector("h1")?.textContent).toBe("FILLET and REVERSE OGEE with FILLET");
    expect(t.querySelector(".codes")?.textContent).toBe("Code FRF");
    expect(t.textContent).toContain("Cuts 1 1⁄8″ on");
    expect(
      screen.getByRole("img", { name: "Calibration bar, 2 inches" }).getAttribute("width"),
    ).toBe("2.2in");
    expect(t.querySelectorAll("tbody tr")).toHaveLength(3);
    expect(t.querySelector("tbody td:last-child")?.textContent).toBe(
      "Width 3⁄16″ · Below board face 1⁄16″",
    );
    expect(t.querySelector(".warning")).toBeNull();
  });

  it("draws the profile full size, in inches, with its dimensions", () => {
    template(undefined);
    const svg = screen.getByRole("img", { name: /^Full-size profile/ });
    expect(svg.getAttribute("width")).toBe("2.725in");
    expect(svg.getAttribute("viewBox")).toBe("0 0 2.725 1.8375");
    expect(svg.querySelector("g")?.getAttribute("transform")).toBeNull();
    expect(svg.querySelector(".t-profile")?.getAttribute("d")).toMatch(/^M0\.30 /);
    const labels = [...svg.querySelectorAll(".t-label")];
    expect(labels.map((l) => l.textContent)).toEqual(["1 1⁄8″ on", "11⁄16″ down"]);
    expect(labels[1]?.getAttribute("text-anchor")).toBe("start");
  });

  it("draws a mirror image for the other end of the board, with readable labels", () => {
    template(undefined);
    const plain = screen.getByRole("img", { name: /^Full-size profile/ });
    const mirror = screen.getByRole("img", { name: /^Mirror image/ });
    expect(mirror.querySelector("g")?.getAttribute("transform")).toBe(
      "translate(2.725 0) scale(-1 1)",
    );
    const x = (svg: Element, i: number): number =>
      Number(svg.querySelectorAll(".t-label")[i]?.getAttribute("x"));
    expect(x(mirror, 0)).toBeCloseTo(2.725 - x(plain, 0));
    expect(x(mirror, 1)).toBeCloseTo(2.725 - x(plain, 1));
    expect(mirror.querySelectorAll(".t-label")[1]?.getAttribute("text-anchor")).toBe("end");
    expect(screen.getByText("Mirror image, for the other end of the board.")).toBeTruthy();
  });

  it("gives both codes when the step letters change it", () => {
    const t = template([
      { type: "fillet", w: 0.1875, step: -0.0625 },
      { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
      { type: "fillet", w: 0.1875, step: 0.125 },
    ]);
    expect(t.querySelector(".codes")?.textContent).toBe("Code FRrF · without step letters FRF");
  });

  it("warns when the profile is wider than a letter page", () => {
    const t = template([
      { type: "fillet", w: 3 },
      { type: "fillet", w: 3 },
      { type: "fillet", w: 1 },
    ]);
    expect(t.querySelector(".warning")?.textContent).toMatch(/wider than a letter page/);
  });
});
