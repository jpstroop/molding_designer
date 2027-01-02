import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { codeLine } from "../../../src/ui/export/printHeading";
import { headingHeight } from "../../../src/ui/export/printHeading";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";

const { page, heading } = PRINT_LAYOUT;

/** Each character of a name a tenth of an inch wide. */
function nameWidth(text: string): number {
  return text.length / 10;
}

const NAME_LINE = 10 * page.width;
const CODE_LINE = Math.floor(page.width / heading.codeChar);

/** A full-size heading's height with this many lines of name and of codes. */
function lines(name: number, codes: number): number {
  return heading.fullSize + name * heading.nameLine + codes * heading.codeLine;
}

describe("codeLine", () => {
  it("gives the code without step letters only when it differs", () => {
    expect(codeLine({ withSteps: "FRF", withoutSteps: "FRF" })).toBe("Code FRF");
    expect(codeLine({ withSteps: "FdF", withoutSteps: "FF" })).toBe(
      "Code FdF · without step letters FF",
    );
  });
});

describe("headingHeight", () => {
  it("takes one line each for a short name and code", () => {
    expect(headingHeight("FILLET", "Code F", false, nameWidth)).toBeCloseTo(lines(1, 1));
  });

  it("leaves out the calibration bar's room and adds the note's when shrunk", () => {
    const full = headingHeight("FILLET", "Code F", false, nameWidth);
    expect(full - headingHeight("FILLET", "Code F", true, nameWidth)).toBeCloseTo(
      heading.fullSize - heading.shrunk,
    );
  });

  it("wraps a name between words once it is longer than a line", () => {
    const first = "A".repeat(NAME_LINE - 2);
    expect(headingHeight(`${first} B`, "Code F", false, nameWidth)).toBeCloseTo(lines(1, 1));
    expect(headingHeight(`${first} BB`, "Code F", false, nameWidth)).toBeCloseTo(lines(2, 1));
    expect(headingHeight(`${first} BB ${first}`, "Code F", false, nameWidth)).toBeCloseTo(
      lines(3, 1),
    );
  });

  it("starts a code longer than a line on its own line and breaks it there", () => {
    const code = "F".repeat(CODE_LINE + 1);
    expect(headingHeight("FILLET", `Code ${code}`, false, nameWidth)).toBeCloseTo(lines(1, 3));
    expect(headingHeight("FILLET", `Code ${code} · FF`, false, nameWidth)).toBeCloseTo(lines(1, 3));
    expect(headingHeight("FILLET", code, false, nameWidth)).toBeCloseTo(lines(1, 2));
  });
});
