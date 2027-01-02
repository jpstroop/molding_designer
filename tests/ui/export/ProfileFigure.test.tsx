import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElement } from "../../../src/core/element";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import type { RightSide } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { PRINT_LAYOUT } from "../../../src/ui/export/printLayout";
import { ProfileFigure } from "../../../src/ui/export/ProfileFigure";
import { START } from "../../../src/ui/state/sample";
import { describeProfile } from "../../../src/ui/state/profileDescription";

/** A measure by which any label fits on a line. */
const FITS = (): number => 0;

function figures(
  inputs: ReadonlyArray<ProfileElementInput> | undefined,
  rightInputs?: ReadonlyArray<ProfileElementInput>,
  center: ProfileElement = patchCenter(NO_CENTER, { w: 0.5 }),
  scale = 1,
): void {
  const left = inputs === undefined ? START : createElements(inputs);
  const rightElements = createElements(rightInputs ?? [], left.length + 1);
  const right: RightSide = { elements: rightElements, mirror: false, center };
  const { board, title } = describeProfile({ left, right });
  render(
    <>
      {[false, true].map((mirrored) => (
        <ProfileFigure
          key={String(mirrored)}
          board={board}
          name={title.name}
          mirrored={mirrored}
          scale={scale}
          labelWidth={FITS}
        />
      ))}
    </>,
  );
}

const START_INPUTS: ReadonlyArray<ProfileElementInput> = [
  { type: "fillet", w: 0.1875, step: -0.0625 },
  { type: "reverseOgee", w: 0.75, h: 0.5, step: -0.0625 },
  { type: "fillet", w: 0.1875, step: -0.0625 },
];

describe("ProfileFigure", () => {
  it("draws the profile full size, in inches, with its dimensions", () => {
    figures(undefined);
    const svg = screen.getByRole("img", { name: /^Full-size profile/ });
    expect(svg.getAttribute("width")).toBe("3.175in");
    expect(svg.getAttribute("viewBox")).toBe("0 0 3.175 1.9875");
    expect(svg.querySelector("g")?.getAttribute("transform")).toBeNull();
    expect(svg.querySelector(".t-profile")?.getAttribute("d")).toMatch(/^M0\.60 /);
    const labels = [...svg.querySelectorAll(".t-label")];
    expect(labels.map((l) => l.textContent)).toEqual(["1 1⁄8″ on", "11⁄16″ down"]);
    expect(labels[1]?.getAttribute("text-anchor")).toBe("start");
  });

  it("shrinks the whole drawing by its scale, keeping the true dimensions", () => {
    figures(undefined, undefined, undefined, 0.5);
    const svg = screen.getByRole("img", { name: /^Profile, not to scale: / });
    const mirror = screen.getByRole("img", { name: /^Mirror image, not to scale: / });
    for (const drawn of [svg, mirror]) {
      expect(drawn.getAttribute("width")).toBe("1.5875in");
      expect(drawn.getAttribute("height")).toBe("0.9938in");
      expect(drawn.getAttribute("viewBox")).toBe("0 0 3.175 1.9875");
      const labels = [...drawn.querySelectorAll(".t-label")];
      expect(labels.map((l) => l.textContent)).toEqual(["1 1⁄8″ on", "11⁄16″ down"]);
    }
  });

  it("gives the overall width and depth to the nearest thirty-second", () => {
    figures([{ type: "fillet", w: 3.15625, step: -0.3 }]);
    const svg = screen.getByRole("img", { name: /^Full-size profile/ });
    const labels = [...svg.querySelectorAll(".t-label")];
    expect(labels.map((l) => l.textContent)).toEqual(["3 5⁄32″ on", "≈5⁄16″ down"]);
  });

  const { pad, dimGap, dimLabelGap } = PRINT_LAYOUT;
  const room = pad.right - dimGap - dimLabelGap;

  it.each([
    { when: "it leaves room beside it", width: room - 0.05, lines: 1 },
    { when: "it only just fits", width: room, lines: 2 },
    { when: "the browser can't measure it", width: undefined, lines: 2 },
  ])("puts the depth's label on $lines line(s) when $when", ({ width, lines }) => {
    const { board, title } = describeProfile({ left: START, right: ONE_SIDED });
    render(
      <ProfileFigure
        board={board}
        name={title.name}
        mirrored={false}
        scale={1}
        labelWidth={width === undefined ? undefined : (): number => width}
      />,
    );
    const [, ...depth] = [...screen.getByRole("img").querySelectorAll(".t-label")];
    expect(depth.map((l) => l.textContent)).toEqual(
      lines === 1 ? ["11⁄16″ down"] : ["11⁄16″", "down"],
    );
    expect(new Set(depth.map((l) => l.getAttribute("x"))).size).toBe(1);
    const middle = depth.reduce((sum, l) => sum + Number(l.getAttribute("y")), 0) / depth.length;
    expect(middle).toBeCloseTo(0.3 + 0.6875 / 2 + PRINT_LAYOUT.font / 3);
  });

  it("draws a 1⁄16″ grid from the board edge and the face, heavier every 1⁄4″ and inch", () => {
    figures(undefined);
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
    figures(undefined);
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
    figures(undefined, START_INPUTS);
    const svg = screen.getByRole("img", { name: /^Full-size profile/ });
    expect(svg.querySelector(".t-uncut")?.getAttribute("d")?.split(" L")).toHaveLength(4);
  });

  it("draws a mirror image for the other end of the board, with readable labels", () => {
    figures(undefined);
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
  });

  it("draws a two-sided board between its edges, with its overall width", () => {
    figures(undefined, START_INPUTS);
    const svg = screen.getByRole("img", { name: /^Full-size profile/ });
    expect(svg.querySelectorAll(".t-profile")).toHaveLength(3);
    expect(svg.querySelectorAll(".t-edge")).toHaveLength(2);
    expect(svg.querySelector(".t-label")?.textContent).toBe("2 3⁄4″ wide");
    expect(svg.querySelector(".t-face")).toBeNull();
  });

  it("draws a center element that stands above the sides, with room above it", () => {
    figures(START_INPUTS, START_INPUTS, patchCenter(NO_CENTER, { type: "bead" }));
    const svg = screen.getByRole("img", { name: /^Full-size profile/ });
    expect(svg.querySelectorAll(".t-profile")).toHaveLength(3);
    expect(svg.querySelector(".t-label")?.textContent).toBe("2 1⁄2″ wide");
    expect(svg.querySelectorAll(".t-label")[1]?.textContent).toMatch(/^\S+″ deep$/);
  });
});
