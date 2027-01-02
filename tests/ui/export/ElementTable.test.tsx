import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { ElementTable } from "../../../src/ui/export/ElementTable";
import { tableSections } from "../../../src/ui/export/tableSections";
import { START } from "../../../src/ui/state/sample";

describe("ElementTable", () => {
  it("heads its columns and lists every section in order", () => {
    const right = { elements: START, mirror: false, center: NO_CENTER };
    render(<ElementTable sections={tableSections({ left: START, right })} />);
    const headings = screen.getAllByRole("columnheader").map((h) => h.textContent);
    expect(headings).toEqual([
      "#",
      "Element",
      "Code",
      "Across",
      "Down",
      "Sizes",
      "Left side",
      "Right side",
    ]);
    expect(screen.getAllByRole("row")).toHaveLength(1 + 2 * (1 + START.length));
  });

  it("has no side headings for a one-sided profile", () => {
    render(<ElementTable sections={tableSections({ left: START, right: ONE_SIDED })} />);
    expect(screen.getAllByRole("columnheader")).toHaveLength(6);
    expect(screen.getAllByRole("row")).toHaveLength(1 + START.length);
  });
});
