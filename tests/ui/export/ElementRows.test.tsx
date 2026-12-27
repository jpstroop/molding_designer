import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import type { JSX } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NO_CENTER } from "../../../src/core/sides";
import { ElementRows } from "../../../src/ui/export/ElementRows";
import { SideHeading } from "../../../src/ui/export/ElementRows";
import { START } from "../../../src/ui/state/sample";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { ONE_SIDED } from "../../../src/core/sides";

function table(body: JSX.Element): ReadonlyArray<ReadonlyArray<string | null>> {
  render(
    <table>
      <tbody>{body}</tbody>
    </table>,
  );
  return screen.getAllByRole("row").map((r) =>
    within(r)
      .queryAllByRole("cell")
      .map((c) => c.textContent),
  );
}

const naming = describeProfile({ left: START, right: ONE_SIDED }).analysis.naming;

describe("ElementRows", () => {
  it("numbers each element with its label, code and sizes", () => {
    const rows = table(<ElementRows elements={START} naming={naming} twoSided={false} />);
    expect(rows.map((r) => r.slice(0, 3))).toEqual([
      ["1", "FILLET", "F"],
      ["2", "REVERSE OGEE", "R"],
      ["3", "FILLET", "F"],
    ]);
    expect(rows[0]?.[3]).toBe("Width 3⁄16″ · Below board face 1⁄16″");
  });

  it("gives a sweep below 90°", () => {
    const swept = START.map((e) => (e.type === "reverseOgee" ? { ...e, sweep: 60 } : e));
    const rows = table(<ElementRows elements={swept} naming={naming} twoSided={false} />);
    expect(rows[1]?.[3]).toMatch(/ · Sweep 60° · /);
  });

  it("gives the innermost element of a two-sided profile its step, not a depth", () => {
    const rows = table(<ElementRows elements={START} naming={naming} twoSided />);
    expect(rows[0]?.[3]).not.toMatch(/Below board face/);
  });

  it("marks the center element with ℄ and gives its sizes", () => {
    const rows = table(<ElementRows elements={[NO_CENTER]} naming={naming} twoSided center />);
    expect(rows[0]?.[0]).toBe("℄");
    expect(rows[0]?.[3]).toMatch(/^Width /);
  });
});

describe("SideHeading", () => {
  it("heads the rows of a side across the table", () => {
    table(<SideHeading text="Left side" />);
    const heading = screen.getByRole("columnheader", { name: "Left side" });
    expect(heading.getAttribute("colspan")).toBe("4");
  });
});
