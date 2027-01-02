import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import { ElementRows } from "../../../src/ui/export/ElementRows";
import { START } from "../../../src/ui/state/sample";
import { describeProfile } from "../../../src/ui/state/profileDescription";

const { naming } = describeProfile({ left: START, right: ONE_SIDED }).analysis;
const ROWS = [
  { id: 1, mark: "1", across: "1⁄2″ to 1⁄4″", down: "1⁄8″", sizes: "Width 3⁄16″" },
  { id: 2, mark: "2", across: "1⁄4″ to 0″", down: "0″", sizes: "Width 3⁄4″" },
];

function renderRows(heading: string | undefined): void {
  render(
    <table>
      <tbody>
        <ElementRows section={{ heading, naming, rows: ROWS }} />
      </tbody>
    </table>,
  );
}

describe("ElementRows", () => {
  it("gives each element its number, label, code, distances and sizes", () => {
    renderRows(undefined);
    const rows = screen.getAllByRole("row").map((r) =>
      within(r)
        .getAllByRole("cell")
        .map((c) => c.textContent),
    );
    expect(rows).toEqual([
      ["1", "FILLET", "F", "1⁄2″ to 1⁄4″", "1⁄8″", "Width 3⁄16″"],
      ["2", "REVERSE OGEE", "R", "1⁄4″ to 0″", "0″", "Width 3⁄4″"],
    ]);
  });

  it("heads a side's rows across the table", () => {
    renderRows("Left side");
    const heading = screen.getByRole("columnheader", { name: "Left side" });
    expect(heading.getAttribute("colspan")).toBe("6");
    expect(screen.getAllByRole("row")).toHaveLength(3);
  });
});
