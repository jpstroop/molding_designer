import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { buildBoard } from "../../../src/core/geometry/board";
import type { ProfileElement } from "../../../src/core/element";
import type { RightSide } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { builtRight } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { analyze } from "../../../src/core/analysis";
import { codeVariants } from "../../../src/core/naming/codes";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { PrintTemplate } from "../../../src/ui/export/PrintTemplate";
import { profileTitle } from "../../../src/ui/summary/ProfileSummary";
import { START } from "../../../src/ui/state/designer";
import { nth } from "../../support/queries";
import { queryRequired } from "../../support/queries";

function template(
  inputs: ReadonlyArray<ProfileElementInput> | undefined,
  rightInputs?: ReadonlyArray<ProfileElementInput>,
  center: ProfileElement = patchCenter(NO_CENTER, { w: 0.5 }),
  mirror = false,
): HTMLElement {
  const left = inputs === undefined ? START : createElements(inputs);
  const analysis = analyze(left, DEFAULT_NAMING_OPTIONS);
  const rightElements = createElements(rightInputs ?? [], left.length + 1);
  const right: RightSide = { elements: rightElements, mirror, center };
  const rightAnalysis = analyze(rightElements, DEFAULT_NAMING_OPTIONS);
  const board = buildBoard(left, builtRight(left, right), center);
  const codes = codeVariants(left, DEFAULT_NAMING_OPTIONS, analysis);
  render(
    <PrintTemplate
      left={left}
      analysis={analysis}
      right={right}
      rightAnalysis={rightAnalysis}
      board={board}
      title={profileTitle(left, right, analysis, codes, board)}
    />,
  );
  return screen.getByRole("region", { name: "Printable template" });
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
    expect(t.querySelector(".warning")).toBeNull();
  });

  it("draws the profile full size, in inches, with its dimensions", () => {
    template(undefined);
    const svg = screen.getByRole("img", { name: /^Full-size profile/ });
    expect(svg.getAttribute("width")).toBe("3.175in");
    expect(svg.getAttribute("viewBox")).toBe("0 0 3.175 1.9875");
    expect(svg.querySelector("g")?.getAttribute("transform")).toBeNull();
    expect(svg.querySelector(".t-profile")?.getAttribute("d")).toMatch(/^M0\.60 /);
    const labels = [...svg.querySelectorAll(".t-label")];
    expect(labels.map((l) => l.textContent)).toEqual(["1 1⁄8″ on", "11⁄16″ down"]);
    expect(labels[1]?.getAttribute("text-anchor")).toBe("start");
  });

  it("draws a 1⁄16″ grid from the board edge and the face, heavier every 1⁄4″ and inch", () => {
    template(undefined);
    const svg = screen.getByRole("img", { name: /^Full-size profile/ });
    const lines = [...svg.querySelectorAll(".t-grid path")];
    const weights = lines.map((l) => l.getAttribute("class"));
    expect(weights[0]).toBe("t-g16");
    expect(weights.at(-1)).toBe("t-gin");
    expect(weights.indexOf("t-g4")).toBeGreaterThan(weights.lastIndexOf("t-g16"));
    const inch = lines.filter((l) => l.getAttribute("class") === "t-gin");
    expect(inch.map((l) => l.getAttribute("d"))).toEqual([
      "M0.60 1.24 L0.60 0.05",
      "M1.60 1.24 L1.60 0.05",
      "M0.35 0.30 L2.13 0.30",
    ]);
    const text = (l: globalThis.Element): string | null => l.textContent;
    const labels = [...svg.querySelectorAll(".t-glab")];
    expect(labels.map(text)).toEqual(["0″", "1⁄2″", "1″", "1 1⁄2″", "0″", "1⁄2″"]);
    expect(labels.map((l) => l.getAttribute("text-anchor"))).toEqual([
      "middle",
      "middle",
      "middle",
      "middle",
      "end",
      "end",
    ]);
    const mirror = screen.getByRole("img", { name: /^Mirror image/ });
    const side = [...mirror.querySelectorAll(".t-glab")].at(-1);
    expect(side?.getAttribute("text-anchor")).toBe("start");
  });

  it("shows the corner the cut removed, with 0,0 where the board edge meets the face", () => {
    template(undefined);
    const svg = screen.getByRole("img", { name: /^Full-size profile/ });
    expect(svg.querySelector(".t-uncut")?.getAttribute("d")?.split(" L")).toHaveLength(3);
    const origin = svg.querySelector(".t-origin");
    const label = svg.querySelector(".t-origin-label");
    expect(label?.textContent).toBe("0,0");
    expect(label?.getAttribute("text-anchor")).toBe("end");
    expect(Number(label?.getAttribute("x"))).toBeLessThan(Number(origin?.getAttribute("cx")));
    const mirror = screen.getByRole("img", { name: /^Mirror image/ });
    expect(mirror.querySelector(".t-origin-label")?.getAttribute("text-anchor")).toBe("start");
  });

  it("carries the uncut corner across a two-sided board and down its right edge", () => {
    template(undefined, START_INPUTS);
    const svg = screen.getByRole("img", { name: /^Full-size profile/ });
    expect(svg.querySelector(".t-uncut")?.getAttribute("d")?.split(" L")).toHaveLength(4);
  });

  it("draws a mirror image for the other end of the board, with readable labels", () => {
    template(undefined);
    const plain = screen.getByRole("img", { name: /^Full-size profile/ });
    const mirror = screen.getByRole("img", { name: /^Mirror image/ });
    expect(mirror.querySelector("g")?.getAttribute("transform")).toBe(
      "translate(3.175 0) scale(-1 1)",
    );
    const x = (svg: Element, i: number): number =>
      Number(svg.querySelectorAll(".t-label")[i]?.getAttribute("x"));
    expect(x(mirror, 0)).toBeCloseTo(3.175 - x(plain, 0));
    expect(x(mirror, 1)).toBeCloseTo(3.175 - x(plain, 1));
    expect(mirror.querySelectorAll(".t-label")[1]?.getAttribute("text-anchor")).toBe("end");
    expect(screen.getByText("Mirror image, for the other end of the board.")).toBeTruthy();
  });

  it("draws a two-sided board between its edges, with its overall width", () => {
    template(undefined, START_INPUTS);
    const svg = screen.getByRole("img", { name: /^Full-size profile/ });
    expect(svg.querySelectorAll(".t-profile")).toHaveLength(3);
    expect(svg.querySelectorAll(".t-edge")).toHaveLength(2);
    expect(svg.querySelector(".t-label")?.textContent).toBe("2 3⁄4″ wide");
    expect(svg.querySelector(".t-face")).toBeNull();
  });

  it("draws a center element that stands above the sides, with room above it", () => {
    template(START_INPUTS, START_INPUTS, patchCenter(NO_CENTER, { type: "bead" }));
    const svg = screen.getByRole("img", { name: /^Full-size profile/ });
    expect(svg.querySelectorAll(".t-profile")).toHaveLength(3);
    expect(svg.querySelector(".t-label")?.textContent).toBe("2 1⁄2″ wide");
    expect(svg.querySelectorAll(".t-label")[1]?.textContent).toMatch(/^\S+″ deep$/);
  });

  it("gives both codes when the step letters change it", () => {
    const t = template([
      { type: "fillet", w: 0.1875, step: -0.0625 },
      { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
      { type: "fillet", w: 0.1875, step: 0.125 },
    ]);
    expect(within(t).getByText(/^Code /).textContent).toBe("Code FRrF · without step letters FRF");
  });

  it("warns when the profile is wider than a letter page", () => {
    const t = template([
      { type: "fillet", w: 3 },
      { type: "fillet", w: 3 },
      { type: "fillet", w: 1 },
    ]);
    expect(queryRequired(t, ".warning", HTMLElement).textContent).toMatch(
      /wider than a letter page/,
    );
  });
});
