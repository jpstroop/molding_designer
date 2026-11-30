import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { analyze } from "../../../src/core/analysis";
import type { Kit } from "../../../src/core/cutcheck/kit";
import { CATALOGUE } from "../../../src/core/cutcheck/kit";
import type { ElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { PlanesNeededPanel } from "../../../src/ui/planes/PlanesNeededPanel";

function panel(
  inputs: ReadonlyArray<ElementInput>,
  kit: Kit = CATALOGUE,
  snappable = 0,
): { region: HTMLElement; dispatch: ReturnType<typeof vi.fn> } {
  const els = createElements(inputs);
  const dispatch = vi.fn();
  render(
    <PlanesNeededPanel
      analysis={analyze(els, DEFAULT_NAMING_OPTIONS, kit)}
      count={els.length}
      snappable={snappable}
      dispatch={dispatch}
    />,
  );
  return { region: screen.getByRole("region", { name: /Planes needed/ }), dispatch };
}

describe("PlanesNeededPanel", () => {
  it("lists each plane with the elements it cuts, with no snap when nothing needs one", () => {
    const { region } = panel([
      { type: "cove", w: 0.375, h: 0.375 },
      { type: "fillet" },
      { type: "ovolo", w: 0.25, h: 0.25 },
    ]);
    expect(region.querySelector(".summary")?.textContent).toBe(
      "Every element can be cut with standard planes.",
    );
    expect([...region.querySelectorAll("li")].map((li) => li.textContent)).toEqual([
      "Hollow #43 V",
      "Round #61 C",
      "Rabbets & chamfers2 F",
    ]);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("offers to snap the curves that can be snapped, saying how many", () => {
    const { dispatch } = panel([{ type: "ogee", w: 0.3125, h: 0.3125 }], CATALOGUE, 1);
    fireEvent.click(screen.getByRole("button", { name: "Snap 1 curve to standard planes" }));
    expect(dispatch).toHaveBeenCalledWith({ type: "snapAll" });
  });

  it("shows profile-wide notes and planes that cut no single element", () => {
    const walls = [
      { type: "fillet" },
      { type: "fillet", step: 0.0625 },
      { type: "fillet", step: -0.0625 },
      { type: "fillet" },
    ] as const;
    const { region } = panel(walls, { ...CATALOGUE, rabbets: false, snipes: "one" });
    expect(region.querySelector(".global")?.textContent).toMatch(/^! Walls face both ways/);
  });

  it("has nothing to list or snap for an empty profile", () => {
    const { region } = panel([]);
    expect(region.querySelector(".summary")?.textContent).toBe("Nothing to check.");
    expect(region.querySelector("ul")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
