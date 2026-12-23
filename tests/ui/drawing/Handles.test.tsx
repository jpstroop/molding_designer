import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import { Handles } from "../../../src/ui/drawing/Handles";
import { handleKnobs } from "../../../src/ui/drawing/Handles";
import { gripResize } from "../../../src/ui/drawing/Handles";
import type { PixelBox } from "../../../src/ui/drawing/spans";
import { SCREEN_LAYOUT } from "../../../src/ui/drawing/screenLayout";
import { queryEvery } from "../../support/queries";
import { queryRequired } from "../../support/queries";

const BOX = { x0: 10, y0: 20, x1: 110, y1: 70 };

function handles(
  input: ProfileElementInput,
  down: boolean | undefined,
  coarse = false,
  box: PixelBox = BOX,
  stepped = false,
  stopped: ReadonlyArray<string> = [],
): {
  svg: SVGSVGElement;
  onStart: ReturnType<typeof vi.fn>;
} {
  const onStart = vi.fn();
  const { container } = render(
    <svg>
      <Handles
        knobs={handleKnobs({ e: createElement(input, 1), down, box, stepped }, coarse)}
        stopped={stopped}
        onStart={onStart}
      />
    </svg>,
  );
  return { svg: queryRequired(container, "svg", SVGSVGElement), onStart };
}

function tips(svg: SVGSVGElement): ReadonlyArray<string | null> {
  return queryEvery(svg, ".handle title", SVGElement).map((t) => t.textContent);
}

function at(svg: SVGSVGElement, name: string): ReadonlyArray<string | null> {
  const r = svg.querySelector(`rect.handle-${name}`);
  return [r?.getAttribute("x") ?? null, r?.getAttribute("y") ?? null];
}

describe("Handles", () => {
  it("puts handles on the sides that move and the corner between them", () => {
    const { svg, onStart } = handles({ type: "ovolo" }, true);
    expect(svg.querySelectorAll("rect.handle")).toHaveLength(3);
    expect(at(svg, "right")).toEqual(["105", "40"]);
    expect(at(svg, "bottom")).toEqual(["55", "65"]);
    expect(at(svg, "bottom-right")).toEqual(["105", "65"]);
    fireEvent.pointerDown(queryRequired(svg, "rect.handle-bottom-right", SVGElement));
    expect(onStart).toHaveBeenLastCalledWith(
      { kind: "resize", grip: { sx: 1, sy: 1 } },
      expect.anything(),
    );
    expect(svg.querySelector("rect.handle-bottom-right title")?.textContent).toMatch(/proportions/);
    expect(svg.querySelector("rect.handle-right title")?.textContent).toMatch(/the width/);
    expect(svg.querySelector("rect.handle-bottom title")?.textContent).toMatch(/the height/);
  });

  it("puts them on the top for an element that grows upward", () => {
    const { svg } = handles({ type: "bead" }, false);
    expect([...svg.querySelectorAll("rect.handle")].map((r) => r.getAttribute("class"))).toEqual([
      "handle handle-right",
      "handle handle-top",
      "handle handle-top-right",
    ]);
    expect(at(svg, "top-right")).toEqual(["105", "15"]);
  });

  it("has only a side handle when which way the element grows isn't known", () => {
    const { svg } = handles({ type: "ovolo" }, undefined);
    expect(queryEvery(svg, "rect.handle", SVGElement).map((r) => r.getAttribute("class"))).toEqual([
      "handle handle-right",
    ]);
  });

  it("puts a small step handle on the left of the box, with nothing else, when it has a step", () => {
    const { svg, onStart } = handles({ type: "fillet" }, true, false, BOX, true);
    const step = queryRequired(svg, "circle.handle-step", SVGElement);
    expect(step.getAttribute("class")).toBe("handle handle-step");
    expect([step.getAttribute("cx"), step.getAttribute("cy"), step.getAttribute("r")]).toEqual([
      "10",
      "45",
      "5",
    ]);
    expect(step.querySelector("title")?.textContent).toMatch(/up or down/);
    fireEvent.pointerDown(step);
    expect(onStart).toHaveBeenLastCalledWith({ kind: "step" }, expect.anything());
    expect(svg.querySelectorAll("rect.handle")).toHaveLength(1);
    expect(handles({ type: "fillet" }, true).svg.querySelector(".handle-step")).toBeNull();
  });

  it("tells how to drag each handle, keeping the proportions with Shift or ⌘ from a side", () => {
    expect(tips(handles({ type: "ovolo" }, true).svg)).toEqual([
      "Drag out or in to change the width; hold Shift or ⌘ to keep the proportions",
      "Drag out or in to change the height; hold Shift or ⌘ to keep the proportions",
      "Drag out to enlarge or in to shrink, keeping the proportions",
    ]);
    expect(tips(handles({ type: "fillet" }, true, false, BOX, true).svg)).toEqual([
      "Drag up or down to raise or drop the element",
      "Drag out or in to change the width; hold Shift or ⌘ to keep the proportions",
    ]);
  });

  it("has only a side handle for an element without a height", () => {
    const { svg } = handles({ type: "fillet" }, true);
    expect([...svg.querySelectorAll("rect.handle")].map((r) => r.getAttribute("class"))).toEqual([
      "handle handle-right",
    ]);
  });
});

interface Knob {
  readonly name: string;
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

function knobs(svg: SVGSVGElement): ReadonlyArray<Knob> {
  return queryEvery(svg, "circle.knob", SVGElement).map((c) => ({
    name: c.getAttribute("class") ?? "",
    cx: Number(c.getAttribute("cx")),
    cy: Number(c.getAttribute("cy")),
    r: Number(c.getAttribute("r")),
  }));
}

function outsideBox(k: Knob, box: PixelBox): boolean {
  const gap = SCREEN_LAYOUT.touchKnobGap;
  return (
    k.cx - k.r >= box.x1 + gap ||
    k.cy - k.r >= box.y1 + gap ||
    k.cy + k.r <= box.y0 - gap ||
    k.cx + k.r <= box.x0 - gap
  );
}

function apart(a: Knob, b: Knob): boolean {
  return Math.hypot(a.cx - b.cx, a.cy - b.cy) >= a.r + b.r + SCREEN_LAYOUT.touchKnobGap;
}

describe("Handles for a coarse pointer", () => {
  it("draws each handle as a finger-sized knob just outside the box", () => {
    const { svg, onStart } = handles({ type: "ovolo" }, true, true);
    expect(svg.querySelector("rect")).toBeNull();
    expect(knobs(svg)).toEqual([
      { name: "handle knob handle-right", cx: 128, cy: 45, r: 14 },
      { name: "handle knob handle-bottom", cx: 60, cy: 88, r: 14 },
      { name: "handle knob handle-bottom-right", cx: 128, cy: 88, r: 14 },
    ]);
    expect(svg.querySelector("circle.handle-right title")?.textContent).toMatch(/the width/);
    fireEvent.pointerDown(queryRequired(svg, "circle.handle-bottom-right", SVGElement));
    expect(onStart).toHaveBeenLastCalledWith(
      { kind: "resize", grip: { sx: 1, sy: 1 } },
      expect.anything(),
    );
    fireEvent.pointerDown(queryRequired(svg, "circle.handle-bottom", SVGElement));
    expect(onStart).toHaveBeenLastCalledWith(
      { kind: "resize", grip: { sx: 0, sy: 1 } },
      expect.anything(),
    );
    fireEvent.pointerDown(queryRequired(svg, "circle.handle-right", SVGElement));
    expect(onStart).toHaveBeenLastCalledWith(
      { kind: "resize", grip: { sx: 1, sy: 0 } },
      expect.anything(),
    );
  });

  it("puts the knobs above an element that grows upward", () => {
    const { svg } = handles({ type: "bead" }, false, true);
    expect(knobs(svg).map((k) => [k.name, k.cx, k.cy])).toEqual([
      ["handle knob handle-right", 128, 45],
      ["handle knob handle-top", 60, 2],
      ["handle knob handle-top-right", 128, 2],
    ]);
  });

  it("keeps the knobs off a small element and clear of each other", () => {
    const tiny = { x0: 50, y0: 50, x1: 56, y1: 54 };
    for (const down of [true, false]) {
      const all = knobs(handles({ type: "ovolo" }, down, true, tiny, true).svg);
      expect(all).toHaveLength(4);
      for (const k of all) expect(outsideBox(k, tiny)).toBe(true);
      for (const [i, a] of all.entries()) {
        for (const b of all.slice(i + 1)) expect(apart(a, b)).toBe(true);
      }
    }
  });

  it("puts a step knob as big as the others left of the box, halfway up", () => {
    const { svg, onStart } = handles({ type: "fillet" }, true, true, BOX, true);
    expect(knobs(svg)).toEqual([
      { name: "handle knob handle-step", cx: -8, cy: 45, r: 14 },
      { name: "handle knob handle-right", cx: 128, cy: 45, r: 14 },
    ]);
    fireEvent.pointerDown(queryRequired(svg, "circle.handle-step", SVGElement));
    expect(onStart).toHaveBeenLastCalledWith({ kind: "step" }, expect.anything());
  });

  it("tells how to drag each knob, keeping the proportions from the corner, with no keys", () => {
    expect(tips(handles({ type: "ovolo" }, true, true).svg)).toEqual([
      "Drag out or in to change the width; drag the corner to keep the proportions",
      "Drag out or in to change the height; drag the corner to keep the proportions",
      "Drag out to enlarge or in to shrink, keeping the proportions",
    ]);
    expect(tips(handles({ type: "fillet" }, true, true, BOX, true).svg)).toEqual([
      "Drag up or down to raise or drop the element",
      "Drag out or in to change the width",
    ]);
  });

  it("centers the only knob of a narrow fillet beside it", () => {
    const narrow = { x0: 50, y0: 40, x1: 54, y1: 52 };
    expect(knobs(handles({ type: "fillet" }, true, true, narrow).svg)).toEqual([
      { name: "handle knob handle-right", cx: 72, cy: 46, r: 14 },
    ]);
    expect(knobs(handles({ type: "ovolo" }, undefined, true, narrow).svg)).toHaveLength(1);
  });
});

describe("gripResize", () => {
  it("grows an element when a side handle is dragged out, and shrinks it when dragged in", () => {
    expect(gripResize({ sx: 1, sy: 0 }, 10, 3, false)).toEqual({
      axis: "w",
      delta: 10,
      keepRatio: false,
    });
    expect(gripResize({ sx: 1, sy: 0 }, -10, 0, false).delta).toBe(-10);
    expect(gripResize({ sx: 0, sy: -1 }, 0, -8, true)).toEqual({
      axis: "h",
      delta: 8,
      keepRatio: true,
    });
    expect(gripResize({ sx: 0, sy: 1 }, 0, -8, false).delta).toBe(-8);
  });

  it("follows the larger movement from a corner, keeping the proportions", () => {
    expect(gripResize({ sx: 1, sy: -1 }, 12, -5, false)).toEqual({
      axis: "w",
      delta: 12,
      keepRatio: true,
    });
    expect(gripResize({ sx: 1, sy: 1 }, 2, 5, false)).toEqual({
      axis: "h",
      delta: 5,
      keepRatio: true,
    });
  });
});

describe("Handles stopped at the board face", () => {
  const marked = (svg: SVGSVGElement): ReadonlyArray<string | null> =>
    queryEvery(svg, ".handle.stopped", SVGElement).map((h) => h.getAttribute("class"));

  it.each([
    [["step"], ["handle handle-step stopped"]],
    [["w"], ["handle handle-right stopped"]],
    [["h"], ["handle handle-bottom stopped"]],
    [
      ["w", "h"],
      [
        "handle handle-right stopped",
        "handle handle-bottom stopped",
        "handle handle-bottom-right stopped",
      ],
    ],
    [["r"], []],
  ])("marks the handles that change %j, with a bar and a tip", (stopped, expected) => {
    const { svg } = handles({ type: "ovolo" }, true, false, BOX, true, stopped);
    expect(marked(svg)).toEqual(expected);
    expect(svg.querySelectorAll(".stop-bar")).toHaveLength(expected.length);
    expect(tips(svg).filter((t) => t === "Stopped at the board face")).toHaveLength(
      expected.length,
    );
  });

  it("marks a finger's knob too, with the bar inside it", () => {
    const { svg } = handles({ type: "ovolo" }, true, true, BOX, true, ["step"]);
    expect(marked(svg)).toEqual(["handle knob handle-step stopped"]);
    const bar = queryRequired(svg, ".stop-bar", SVGElement);
    const knob = queryRequired(svg, ".handle.stopped", SVGElement);
    const [x, r] = [Number(knob.getAttribute("cx")), Number(knob.getAttribute("r"))];
    expect(Number(bar.getAttribute("x1"))).toBeGreaterThan(x - r);
    expect(Number(bar.getAttribute("x2"))).toBeLessThan(x + r);
    expect(bar.getAttribute("y1")).toBe(knob.getAttribute("cy"));
  });
});

describe("handleKnobs", () => {
  const e = createElement({ type: "ovolo" }, 1);

  it("gives each handle's center, size and look, the step handle first", () => {
    const drawn = handleKnobs({ e, down: true, box: BOX, stepped: true }, false);
    expect(drawn.map((k) => [k.key, k.className, k.round, k.at, k.size])).toEqual([
      ["step", "handle handle-step", true, [10, 45], SCREEN_LAYOUT.handleSize],
      ["right", "handle handle-right", false, [110, 45], SCREEN_LAYOUT.handleSize],
      ["bottom", "handle handle-bottom", false, [60, 70], SCREEN_LAYOUT.handleSize],
      ["bottom-right", "handle handle-bottom-right", false, [110, 70], SCREEN_LAYOUT.handleSize],
    ]);
    expect(drawn.map((k) => k.hold)).toEqual([
      { kind: "step" },
      { kind: "resize", grip: { sx: 1, sy: 0 } },
      { kind: "resize", grip: { sx: 0, sy: 1 } },
      { kind: "resize", grip: { sx: 1, sy: 1 } },
    ]);
  });

  it("gives round knobs outside the box for a coarse pointer", () => {
    const drawn = handleKnobs({ e, down: false, box: BOX, stepped: false }, true);
    expect(drawn.every((k) => k.round && k.size === SCREEN_LAYOUT.touchKnobSize)).toBe(true);
    expect(drawn.every((k) => k.at[0] > BOX.x1 || k.at[1] < BOX.y0)).toBe(true);
  });
});
