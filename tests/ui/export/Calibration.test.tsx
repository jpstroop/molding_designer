import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Calibration } from "../../../src/ui/export/Calibration";
import { CALIBRATION_IN } from "../../../src/ui/export/Calibration";
import { nth } from "../../support/queries";
import { queryRequired } from "../../support/queries";

describe("Calibration", () => {
  it("draws a bar ticked every quarter inch, longer at each inch, labelled in inches", () => {
    render(<Calibration />);
    const svg = screen.getByRole("img", { name: `Calibration bar, ${CALIBRATION_IN} inches` });
    expect(svg.getAttribute("width")).toBe("2.2in");
    expect(svg.querySelector(".cal-bar")?.getAttribute("width")).toBe(String(CALIBRATION_IN));
    const ends = [...svg.querySelectorAll(".cal-tick")].map((l) => l.getAttribute("y2"));
    expect(ends).toEqual(["0.3", "0.2", "0.2", "0.2", "0.3", "0.2", "0.2", "0.2", "0.3"]);
    expect([...svg.querySelectorAll(".cal-label")].map((l) => l.textContent)).toEqual([
      "0″",
      "1″",
      "2″",
    ]);
  });

  it("keeps the end ticks and labels within the bar's length", () => {
    render(<Calibration />);
    const svg = screen.getByRole("img", { name: `Calibration bar, ${CALIBRATION_IN} inches` });
    const n = (el: Element, attribute: string): number => Number(el.getAttribute(attribute));
    const bar = queryRequired(svg, ".cal-bar", SVGElement);
    const left = n(bar, "x");
    const right = left + n(bar, "width");
    const ticks = [...svg.querySelectorAll(".cal-tick")];
    const first = nth(ticks, 0);
    const middle = nth(ticks, 4);
    const last = nth(ticks, 8);
    expect(n(first, "stroke-width")).toBeGreaterThan(0);
    expect(n(first, "x1") - n(first, "stroke-width") / 2).toBeCloseTo(left, 6);
    expect(n(middle, "x1")).toBeCloseTo((left + right) / 2, 6);
    expect(n(last, "x1") + n(last, "stroke-width") / 2).toBeCloseTo(right, 6);
    const labels = [...svg.querySelectorAll(".cal-label")];
    expect(labels.map((l) => l.getAttribute("text-anchor"))).toEqual(["start", "middle", "end"]);
    expect(n(nth(labels, 0), "x")).toBeCloseTo(left, 6);
    expect(n(nth(labels, 2), "x")).toBeCloseTo(right, 6);
  });

  it("sizes the labels to fit under the ticks", () => {
    render(<Calibration />);
    const svg = screen.getByRole("img", { name: `Calibration bar, ${CALIBRATION_IN} inches` });
    const longest = Math.max(
      ...[...svg.querySelectorAll(".cal-tick")].map((l) => Number(l.getAttribute("y2"))),
    );
    for (const label of svg.querySelectorAll(".cal-label")) {
      const size = Number(label.getAttribute("font-size"));
      expect(size).toBeGreaterThan(0);
      expect(Number(label.getAttribute("y")) - size).toBeGreaterThan(longest);
    }
  });
});
