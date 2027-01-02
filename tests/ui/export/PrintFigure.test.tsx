import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import type { PrintFit } from "../../../src/ui/export/printFit";
import { PrintFigure } from "../../../src/ui/export/PrintFigure";
import { START } from "../../../src/ui/state/sample";
import { describeProfile } from "../../../src/ui/state/profileDescription";

function figure(fit: PrintFit, mirrored = false): HTMLElement {
  const { board } = describeProfile({ left: START, right: ONE_SIDED });
  render(
    <PrintFigure board={board} name="Test" mirrored={mirrored} fit={fit} labelWidth={undefined} />,
  );
  return screen.getByRole("figure");
}

describe("PrintFigure", () => {
  it("leaves a full-size upright drawing free to run over sheets", () => {
    const f = figure({ sideways: false, scale: 1, box: undefined });
    expect(f.closest(".figure-box")).toBeNull();
    expect(f.getAttribute("style")).toBeNull();
    expect(f.querySelector("figcaption")?.textContent).toBe(
      "This end: viewed from the rear of the plane, board edge on the left.",
    );
    expect(screen.queryByText(/Not to scale/)).toBeNull();
  });

  it("gives a sideways drawing a box of its turned size, and no note at full size", () => {
    const f = figure({ sideways: true, scale: 1, box: { width: 9, height: 3 } }, true);
    const box = f.closest<HTMLElement>(".figure-box.sideways");
    expect([box?.style.width, box?.style.height]).toEqual(["3in", "9in"]);
    expect([f.style.width, f.style.height]).toEqual(["9in", "3in"]);
    expect(f.querySelector("figcaption")?.textContent).toBe(
      "Mirror image, for the other end of the board.",
    );
    expect(screen.queryByText(/Not to scale/)).toBeNull();
  });

  it("notes at a shrunk drawing that it isn't to scale", () => {
    const f = figure({ sideways: false, scale: 0.5, box: { width: 7.5, height: 6 } });
    const box = f.closest<HTMLElement>(".figure-box");
    expect(box?.classList.contains("sideways")).toBe(false);
    expect([box?.style.width, box?.style.height]).toEqual(["7.5in", "6in"]);
    expect(f.firstElementChild?.textContent).toBe("Not to scale: shrunk to fit the page.");
    expect(screen.getByRole("img", { name: "Profile, not to scale: Test" })).toBeTruthy();
  });
});
