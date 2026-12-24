import { act } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import type { Mock } from "vitest";
import type { ProfileElement } from "../../src/core/element";
import type { RightSide } from "../../src/core/sides";
import { ONE_SIDED } from "../../src/core/sides";
import type { DragChannel } from "../../src/ui/drag/dragChannel";
import { ProfileDrawing } from "../../src/ui/drawing/ProfileDrawing";
import type { DropTarget } from "../../src/ui/drawing/dropTarget";
import { dropTarget } from "../../src/ui/drawing/dropTarget";
import { viewport } from "../../src/ui/drawing/viewport";
import type { DesignerAction } from "../../src/ui/state/designer";
import { EMPTY_HISTORY } from "../../src/ui/state/history";
import { describeProfile } from "../../src/ui/state/profileDescription";
import { START } from "../../src/ui/state/sample";
import { renderInDesigner } from "./designer";
import { nth } from "./queries";
import { queryEvery } from "./queries";
import { queryRequired } from "./queries";
import { required } from "./queries";

/** The scale the drawing is set up at, in pixels per inch. */
export const PPI = 100;

const FRAME = viewport({ width: 0, depth: 0, endY: 0, rise: 0 }, PPI, false).frame;

/** Where `x` inches along the profile is drawn, in pixels. */
export function px(x: number): number {
  return FRAME.ox + x * FRAME.scale;
}

interface Options {
  readonly left?: ReadonlyArray<ProfileElement>;
  readonly selected?: number | undefined;
  readonly right?: RightSide;
  readonly ppi?: number;
  readonly summary?: ReactNode;
}

type Props = Parameters<typeof ProfileDrawing>[0];

/** The drawing's props: the starting profile with its ogee selected, changed by `o`. */
export function props(o: Options = {}): Props {
  return {
    profile: { left: o.left ?? START, right: o.right ?? ONE_SIDED },
    selected: "selected" in o ? o.selected : START[1]?.id,
    ppi: o.ppi ?? PPI,
    history: EMPTY_HISTORY,
    actions: null,
    summary: o.summary ?? null,
  };
}

/** Drags what `drag` carries over `over`, at `x` pixels across. */
export function hover(drag: DragChannel, over: Element | null, x: number): void {
  act(() => {
    drag.over(over, x, 100);
  });
}

/** Drops what `drag` carries. */
export function dropIt(drag: DragChannel): void {
  act(() => {
    drag.drop();
  });
}

/** Renders the drawing with the props `o` gives, and hands back what tests press and check. */
export function setup(o: Options = {}): Props & {
  dispatch: Mock<(action: DesignerAction) => void>;
  drag: DragChannel;
  svg: SVGSVGElement;
  hits: () => ReadonlyArray<SVGElement>;
  hit: (index: number) => SVGElement;
  target: DropTarget;
  rerender: (next: Props) => void;
} {
  const p = props(o);
  const { dispatch, drag, rerender } = renderInDesigner(<ProfileDrawing {...p} />);
  const svg = required(screen.getByRole("img", { name: /^Molding profile: / }), SVGSVGElement);
  const hits = (): ReadonlyArray<SVGElement> => queryEvery(svg, "path.hit", SVGElement);
  return {
    ...p,
    dispatch,
    drag,
    svg,
    hits,
    hit: (index) => nth(hits(), index),
    target: dropTarget(describeProfile(p.profile).board, p.profile, p.ppi),
    rerender: (next): void => {
      rerender(<ProfileDrawing {...next} />);
    },
  };
}

/** The square handle on `side` of the selected element. */
export function handleAt(svg: SVGSVGElement, side: string): SVGElement {
  return queryRequired(svg, `rect.handle-${side}`, SVGElement);
}

/** Where the mark of a drop is drawn, in pixels across. */
export function markX(svg: SVGSVGElement): number {
  return Number(queryRequired(svg, "line.insert-mark", SVGElement).getAttribute("x1"));
}

/** The outline of the element being carried, if one is. */
export function ghostPath(): string | null | undefined {
  return document.querySelector(".drag-ghost.outline path")?.getAttribute("d");
}

/** The labels of the elements as drawn. */
export function labels(svg: SVGSVGElement): ReadonlyArray<string | null> {
  return [...svg.querySelectorAll("text.elabel")].map((t) => t.textContent);
}

/** The classes of each element's outline as drawn. */
export function segClasses(svg: SVGSVGElement): ReadonlyArray<string | null> {
  return [...svg.querySelectorAll("path.seg")].map((p) => p.getAttribute("class"));
}
