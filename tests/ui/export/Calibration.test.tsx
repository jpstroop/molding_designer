import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Calibration } from "../../../src/ui/export/Calibration";
import { CALIBRATION_IN } from "../../../src/ui/export/Calibration";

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
});
