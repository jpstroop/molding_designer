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
import { ElementLayer } from "../../../src/ui/drawing/ElementLayer";
import { viewport } from "../../../src/ui/drawing/viewport";
import { describeProfile } from "../../../src/ui/state/profileDescription";
import { START } from "../../../src/ui/state/sample";
import { nth } from "../../support/queries";
import { queryRequired } from "../../support/queries";

const mirrored = { left: START, right: { ...ONE_SIDED, mirror: true } };
const FRAME = viewport(describeProfile(mirrored).board, 100, false).frame;
const DRAWN = drawnElements(mirrored, FRAME);

function layer(
  marks: boolean,
  coarse = false,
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
        marks={marks}
        selected={2}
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
    expect(svg.querySelectorAll("path.seg.selected")).toHaveLength(1);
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
