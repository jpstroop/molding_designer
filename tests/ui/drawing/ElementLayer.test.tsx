import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import type { Drawn } from "../../../src/ui/drawing/drawnElements";
import { drawnElements } from "../../../src/ui/drawing/drawnElements";
import type { Marked } from "../../../src/ui/drawing/drawnElements";
import { ElementLayer } from "../../../src/ui/drawing/ElementLayer";
import type { LabelPlace } from "../../../src/ui/drawing/labelLayout";
import { viewport } from "../../../src/ui/drawing/viewport";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";
import { nth } from "../../support/queries";
import { queryRequired } from "../../support/queries";

const mirrored = { left: START, right: { ...ONE_SIDED, mirror: true } };
const FRAME = viewport(describeProfile(mirrored).board, 100, false).frame;
const DRAWN = drawnElements(mirrored, FRAME);

const PLACES: ReadonlyArray<LabelPlace> = DRAWN.map((_, k) => ({
  at: [10 * k, 5 * k],
  size: 12 + k,
  box: { x0: 0, y0: 0, x1: 0, y1: 0 },
  lead: undefined,
}));

const SELECTED: Marked = { selected: 2, lifted: undefined, carried: undefined };

function layer(
  marks: boolean,
  coarse = false,
  marked: Marked = SELECTED,
): {
  svg: SVGSVGElement;
  onPress: Mock<(x: Drawn) => void>;
} {
  const onPress = vi.fn<(x: Drawn) => void>();
  const { container } = render(
    <svg>
      <ElementLayer
        drawn={DRAWN}
        frame={FRAME}
        labels={marks ? PLACES : undefined}
        marked={marked}
        coarse={coarse}
        onPress={(x) => {
          onPress(x);
        }}
      />
    </svg>,
  );
  return { svg: queryRequired(container, "svg", SVGSVGElement), onPress };
}

describe("ElementLayer", () => {
  it("draws every element, labelled, with the selected one marked", () => {
    const { svg } = layer(true);
    expect(svg.querySelectorAll("path.seg")).toHaveLength(6);
    expect([...svg.querySelectorAll("text.elabel")].map((t) => t.textContent)).toEqual(
      DRAWN.map((x) => x.label),
    );
    expect([...svg.querySelectorAll("text.elabel")].map((t) => t.getAttribute("y"))).toEqual(
      PLACES.map((p) => String(p.at[1])),
    );
    expect(
      [...svg.querySelectorAll("text.elabel")].map((t) => t.getAttribute("font-size")),
    ).toEqual(PLACES.map((p) => String(p.size)));
    expect(svg.querySelectorAll("path.seg.selected")).toHaveLength(1);
  });

  function marks(marked: Marked): ReadonlyArray<string | null> {
    const { svg } = layer(false, false, marked);
    return [...svg.querySelectorAll("path.seg")].map((p) => p.getAttribute("class"));
  }

  it("lifts the element held, over its selection", () => {
    expect(marks({ selected: 2, lifted: 2, carried: undefined })).toEqual([
      "seg",
      "seg lifted",
      "seg",
      "seg mirror",
      "seg mirror",
      "seg mirror",
    ]);
  });

  it("shows the element carried away as a gap, with its mirrored copy", () => {
    expect(marks({ selected: 2, lifted: 2, carried: 2 })).toEqual([
      "seg",
      "seg carried",
      "seg",
      "seg mirror",
      "seg carried",
      "seg mirror",
    ]);
  });

  it("widens every hit area for a coarse pointer", () => {
    const widths = (svg: SVGSVGElement): ReadonlyArray<string | null> =>
      [...svg.querySelectorAll("path.hit")].map((p) => p.getAttribute("stroke-width"));
    expect(new Set(widths(layer(true).svg))).toEqual(new Set(["18"]));
    expect(new Set(widths(layer(true, true).svg))).toEqual(new Set(["32"]));
  });

  it("leaves the labels out without marks", () => {
    expect(layer(false).svg.querySelector("text.elabel")).toBeNull();
  });

  it("gives only pressable elements a box and outline to press", () => {
    const { svg, onPress } = layer(true);
    const boxes = [...svg.querySelectorAll("rect.hit-box")];
    const hits = [...svg.querySelectorAll("path.hit")];
    expect(boxes).toHaveLength(3);
    expect(hits).toHaveLength(3);
    fireEvent.pointerDown(nth(boxes, 1));
    expect(onPress).toHaveBeenLastCalledWith(DRAWN[1]);
    fireEvent.pointerDown(nth(hits, 2));
    expect(onPress).toHaveBeenLastCalledWith(DRAWN[2]);
  });
});
