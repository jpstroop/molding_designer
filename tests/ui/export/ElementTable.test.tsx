import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { RightSide } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { ElementTable } from "../../../src/ui/export/ElementTable";
import { tableRows } from "../../../src/ui/export/ElementTable";
import { START } from "../../../src/ui/state/sample";

const CENTER = patchCenter(NO_CENTER, { w: 0.5 });

const CASES: ReadonlyArray<{
  readonly profile: string;
  readonly right: RightSide;
  readonly elements: number;
  readonly headings: ReadonlyArray<string>;
}> = [
  { profile: "a one-sided profile", right: ONE_SIDED, elements: 3, headings: [] },
  {
    profile: "two sides and a center",
    right: { elements: START, mirror: false, center: CENTER },
    elements: 7,
    headings: ["Left side", "Center", "Right side"],
  },
  {
    profile: "two sides back to back",
    right: { elements: START, mirror: false, center: NO_CENTER },
    elements: 6,
    headings: ["Left side", "Right side"],
  },
  {
    profile: "a mirrored right side",
    right: { elements: START, mirror: true, center: CENTER },
    elements: 4,
    headings: ["Left side", "Center", "Right side: the left side’s mirror image"],
  },
];

describe("ElementTable", () => {
  it.each(CASES)(
    "lists $profile, with as many rows as counted",
    ({ right, elements, headings }) => {
      const profile = { left: START, right };
      render(<ElementTable profile={profile} />);
      const rows = screen.getAllByRole("row");
      const sides = rows.filter((r) => r.className === "side-heading");
      expect(sides.map((r) => r.textContent)).toEqual(headings);
      expect(rows).toHaveLength(1 + elements + headings.length);
      expect(tableRows(profile)).toEqual({ elements, headings: headings.length });
    },
  );
});
