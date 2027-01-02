import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElement } from "../../../src/core/element";
import type { RightSide } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { PrintTemplate } from "../../../src/ui/export/PrintTemplate";
import { START } from "../../../src/ui/state/sample";
import { WIDE_FONT } from "../../support/canvas";
import { withoutCanvas } from "../../support/canvas";
import { nth } from "../../support/queries";

function template(
  inputs: ReadonlyArray<ProfileElementInput> | undefined,
  rightInputs?: ReadonlyArray<ProfileElementInput>,
  center: ProfileElement = patchCenter(NO_CENTER, { w: 0.5 }),
  mirror = false,
): HTMLElement {
  const left = inputs === undefined ? START : createElements(inputs);
  const rightElements = createElements(rightInputs ?? [], left.length + 1);
  const right: RightSide = { elements: rightElements, mirror, center };
  render(<PrintTemplate profile={{ left, right }} />);
  return screen.getByRole("region", { name: "Printable template" });
}

/** The template's parts after its heading, by class, in the order they print. */
function partsInOrder(t: HTMLElement): ReadonlyArray<string> {
  return Array.from(t.querySelectorAll(".figures, .template-elements, .foot"), (e) => e.className);
}

const START_INPUTS: ReadonlyArray<ProfileElementInput> = [
  { type: "fillet", w: 0.1875, step: -0.0625 },
  { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
  { type: "fillet", w: 0.1875, step: -0.0625 },
];

describe("PrintTemplate", () => {
  it("shows the name, code, measures, calibration bar and element table", () => {
    const t = template(undefined);
    expect(within(t).getByRole("heading", { level: 1 }).textContent).toBe(
      "FILLET and REVERSE OGEE with FILLET",
    );
    expect(within(t).getByText(/^Code /).textContent).toBe("Code FRF");
    expect(t.textContent).toContain("Cuts 1 1⁄8″ on");
    expect(
      screen.getByRole("img", { name: "Calibration bar, 2 inches" }).getAttribute("width"),
    ).toBe("2.2in");
    const rows = within(t).getAllByRole("row");
    expect(rows).toHaveLength(4);
    expect(within(nth(rows, 1)).getAllByRole("cell").at(-1)?.textContent).toBe(
      "Width 3⁄16″ · Below board face 1⁄16″",
    );
    expect(t.querySelector(".not-to-scale")).toBeNull();
    expect(t.className).toBe("print-template");
    expect(partsInOrder(t)).toEqual(["figures paired", "template-elements", "foot"]);
  });

  it("gives the overall sizes and distances alike, to the nearest thirty-second", () => {
    const t = template([{ type: "fillet", w: 3.15625, step: -0.28125 }]);
    expect(t.textContent).toContain("Cuts 3 5⁄32″ on × 9⁄32″ down · chord ≈3 3⁄16″ at 5°");
    expect(within(t).getAllByText("3 5⁄32″ on")).toHaveLength(2);
    expect(within(t).getAllByText("9⁄32″ down")).toHaveLength(2);
    expect(within(t).getByRole("cell", { name: "3 5⁄32″ to 0″" })).toBeTruthy();
    expect(within(t).getByRole("cell", { name: "9⁄32″" })).toBeTruthy();
  });

  it("gives a two-sided board's width and depth to the nearest thirty-second", () => {
    const t = template([{ type: "fillet", w: 0.28125, step: -0.25 }], [{ type: "fillet", w: 0.5 }]);
    expect(t.textContent).toContain("1 9⁄32″ wide × ");
    expect(within(t).getAllByText("1 9⁄32″ wide")).toHaveLength(2);
  });

  /** Every width the sheet gives: under the heading, at each drawing, and the table's largest. */
  function widths(t: HTMLElement): ReadonlyArray<string | undefined> {
    const heading = /(?:Cuts )?(\S+) (?:on|wide) ×/.exec(t.textContent)?.[1];
    const drawn = within(t)
      .getAllByText(/″ (on|wide)$/)
      .map((l) => l.textContent.split(" ")[0]);
    const cells = within(nth(within(t).getAllByRole("row"), 1)).getAllByRole("cell");
    return [heading, ...drawn, nth(cells, 3).textContent.split(" ")[0]];
  }

  it.each<{
    readonly when: string;
    readonly inputs: ReadonlyArray<ProfileElementInput>;
    readonly width: string;
  }>([
    {
      when: "a curve bulges past the board edge",
      inputs: [
        { type: "bevel", w: 0.6875, h: 0.0625, step: 0 },
        { type: "flute", w: 0.25, h: 0.3125, step: 0 },
      ],
      width: "15⁄16″",
    },
    {
      when: "a beak's width is halfway between two fractions",
      inputs: [{ type: "beak", mod: "back", w: 0.359375, h: 0.078125, step: 0 }],
      width: "≈3⁄8″",
    },
    {
      when: "the coves' widths add up to halfway between two fractions",
      inputs: [
        { type: "cove", mod: "back", w: 0.359375, h: 0.25, step: -0.046875 },
        { type: "cove", mod: "back", w: 0.28125, h: 0.296875, sweep: 62, step: -0.046875 },
      ],
      width: "≈21⁄32″",
    },
  ])("gives one overall width everywhere when $when", ({ inputs, width }) => {
    expect(widths(template(inputs))).toEqual([width, width, width, width]);
  });

  it("leaves a bulge past either board edge out of a two-sided board's width", () => {
    const flute: ReadonlyArray<ProfileElementInput> = [
      { type: "fillet", w: 0.25, step: 0 },
      { type: "flute", w: 0.25, h: 0.3125, step: 0 },
    ];
    const t = template(flute, flute);
    expect(t.textContent).toContain("1 1⁄2″ wide × ");
    expect(within(t).getAllByText("1 1⁄2″ wide")).toHaveLength(2);
    expect(within(t).getByRole("cell", { name: "1 1⁄4″ to 1 1⁄2″" })).toBeTruthy();
  });

  it("splits a depth label too long for its room, in the font the sheet prints in", () => {
    const t = template([{ type: "fillet", w: 1, step: -1.28125 }]);
    expect(within(t).getAllByText("1 9⁄32″ down")).toHaveLength(2);
    t.style.fontFamily = WIDE_FONT;
    fireEvent(window, new Event("beforeprint"));
    expect(within(t).getAllByText("down")).toHaveLength(2);
    expect(within(t).queryByText("1 9⁄32″ down")).toBeNull();
  });

  it("draws the profile and its mirror image for the other end of the board", () => {
    const t = template(undefined);
    expect(within(t).getByRole("img", { name: /^Full-size profile: / })).toBeTruthy();
    expect(within(t).getByRole("img", { name: /^Mirror image: / })).toBeTruthy();
    expect(within(t).getByText("Mirror image, for the other end of the board.")).toBeTruthy();
  });

  it("lists a two-sided profile's elements side by side, the center between them", () => {
    const t = template(undefined, START_INPUTS);
    const headings = within(t)
      .getAllByRole("row")
      .filter((r) => r.className === "side-heading")
      .map((r) => r.textContent);
    expect(headings).toEqual(["Left side", "Center", "Right side"]);
    expect(within(t).getAllByRole("row")).toHaveLength(11);
    expect(within(t).getByText("℄")).toBeTruthy();
    expect(t.querySelector(".foot")?.textContent).toBe(
      "Full size. Innermost element first in the table, on each side.",
    );
  });

  it("names a mirrored right side without listing its elements again", () => {
    const t = template(undefined, [], patchCenter(NO_CENTER, { w: 0.5 }), true);
    expect(within(t).getByText("Right side: the left side’s mirror image")).toBeTruthy();
    expect(within(t).getAllByRole("row")).toHaveLength(8);
  });

  it("gives both codes when the step letters change it", () => {
    const t = template([
      { type: "fillet", w: 0.1875, step: -0.0625 },
      { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
      { type: "fillet", w: 0.1875, step: 0.125 },
    ]);
    expect(within(t).getByText(/^Code /).textContent).toBe("Code FRrF · without step letters FRF");
  });

  it("turns both drawings sideways at full size when they are wider than the sheet", () => {
    const t = template([{ type: "fillet", w: 7 }]);
    expect(t.querySelectorAll(".fitted .figures > .figure-box.sideways")).toHaveLength(2);
    expect(within(t).getByRole("img", { name: /^Full-size profile: / })).toBeTruthy();
    expect(within(t).getByRole("img", { name: /^Calibration bar/ })).toBeTruthy();
    expect(t.querySelector(".foot")?.textContent).toMatch(/^Full size\. /);
    expect(t.textContent).not.toMatch(/not to scale|landscape|larger paper/i);
  });

  it("says a profile that fits neither way is not to scale, and claims no size", () => {
    const t = template([{ type: "fillet", w: 12 }]);
    const heading = within(t).getByRole("heading", { level: 1 });
    expect(heading.nextElementSibling?.textContent).toBe(
      "Not to scale: this profile is too large to print at full size, so its drawings are " +
        "shrunk to fit the page. The dimensions give the true sizes.",
    );
    expect(within(t).getAllByText("Not to scale: shrunk to fit the page.")).toHaveLength(2);
    expect(within(t).getAllByText("12″ on")).toHaveLength(2);
    expect(within(t).queryByRole("img", { name: /^Calibration bar/ })).toBeNull();
    expect(t.textContent).not.toMatch(/should measure|Full size/);
    expect(t.querySelector(".foot")?.textContent).toBe("Innermost element first in the table.");
  });

  it("prints wide drawings side by side after the table and its note", () => {
    const t = template([{ type: "fillet", w: 6 }]);
    expect(partsInOrder(t)).toEqual(["foot", "template-elements", "figures paired"]);
  });

  it("keeps the table under deep wide drawings while it fits there", () => {
    const t = template([{ type: "fillet", w: 6, step: -3 }]);
    expect(partsInOrder(t)).toEqual(["figures", "template-elements", "foot"]);
  });

  it("moves a table too long to go under deep wide drawings to the heading", () => {
    const t = template(
      Array.from({ length: 7 }, (): ProfileElementInput => ({
        type: "fillet",
        w: 6 / 7,
        step: -0.5,
      })),
    );
    expect(partsInOrder(t)).toEqual(["foot", "template-elements", "figures"]);
  });

  it("moves a short table to the heading when the heading can't share the first drawing's sheet", () => {
    const t = template([{ type: "fillet", w: 6.5, step: -3 }]);
    expect(partsInOrder(t)).toEqual(["foot", "template-elements", "figures"]);
  });

  it("puts the table first when it can't tell whether it fits under the drawings", () => {
    withoutCanvas();
    const t = template([{ type: "fillet", w: 6, step: -3 }]);
    expect(partsInOrder(t)).toEqual(["foot", "template-elements", "figures"]);
  });

  it("plans the sheets again before printing, for the font the table then has", () => {
    const t = template([
      { type: "fillet", w: 4.25, step: -3 },
      { type: "scotia", mod: "back", w: 0.9, h: 0.27, r: 0.3, sweep: 70, step: -0.0625 },
      { type: "scotia", mod: "back", w: 0.9, h: 0.27, r: 0.3, sweep: 70, step: -0.0625 },
    ]);
    expect(partsInOrder(t)).toEqual(["figures", "template-elements", "foot"]);
    t.style.fontFamily = WIDE_FONT;
    window.dispatchEvent(new Event("beforeprint"));
    expect(partsInOrder(t)).toEqual(["foot", "template-elements", "figures"]);
  });
});
