import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import type { Outline } from "../../../src/ui/drag/dragGhost";
import type { DragSource } from "../../../src/ui/drag/dragSource";
import { dragChannel } from "../../../src/ui/drag/dragChannel";
import type { DropPoint } from "../../../src/ui/drag/dropZone";
import { queryRequired } from "../../support/queries";

interface SpyZone {
  readonly over: Mock<(source: DragSource, at: DropPoint) => void>;
  readonly leave: Mock<() => void>;
  readonly drop: Mock<(source: DragSource, at: DropPoint) => void>;
}

function spyZone(): SpyZone {
  return { over: vi.fn(), leave: vi.fn(), drop: vi.fn() };
}

function page(): { readonly a: Element; readonly inA: Element; readonly b: Element } {
  document.body.innerHTML = `
    <div id="a" data-drop="a"><span id="in-a">in a</span></div>
    <div id="b" data-drop="b"></div>
    <div id="none"></div>`;
  return {
    a: queryRequired(document, "#a", Element),
    inA: queryRequired(document, "#in-a", Element),
    b: queryRequired(document, "#b", Element),
  };
}

const BEAD: DragSource = { kind: "palette", elementType: "bead" };

describe("dragChannel", () => {
  it("tells the nearest zone around what is under the pointer that a drag is over it", () => {
    const { a, inA } = page();
    const drag = dragChannel();
    const zone = spyZone();
    drag.accept(a, zone);
    drag.begin(BEAD);
    drag.over(inA, 3, 4);
    drag.over(a, 5, 6);
    expect(zone.over.mock.calls).toEqual([
      [BEAD, { clientX: 3, clientY: 4, currentTarget: a }],
      [BEAD, { clientX: 5, clientY: 6, currentTarget: a }],
    ]);
    expect(zone.leave).not.toHaveBeenCalled();
  });

  it("tells a zone the drag has left it for another zone, nothing, or an unregistered zone", () => {
    const { a, b } = page();
    const drag = dragChannel();
    const one = spyZone();
    const two = spyZone();
    drag.accept(a, one);
    const unaccept = drag.accept(b, two);
    drag.begin(BEAD);
    drag.over(a, 0, 0);
    drag.over(b, 0, 0);
    expect(one.leave).toHaveBeenCalledTimes(1);
    expect(two.over).toHaveBeenCalledTimes(1);
    drag.over(queryRequired(document, "#none", Element), 0, 0);
    expect(two.leave).toHaveBeenCalledTimes(1);
    drag.over(null, 0, 0);
    drag.over(a, 0, 0);
    unaccept();
    drag.over(b, 0, 0);
    expect(one.leave).toHaveBeenCalledTimes(2);
    expect(two.over).toHaveBeenCalledTimes(1);
    drag.drop();
    expect(two.drop).not.toHaveBeenCalled();
  });

  it("drops on the zone it is over where it was last, and then holds nothing", () => {
    const { a } = page();
    const drag = dragChannel();
    const zone = spyZone();
    drag.accept(a, zone);
    drag.begin({ kind: "sequence", side: "left", index: 1 });
    drag.over(a, 7, 8);
    drag.drop();
    expect(zone.drop).toHaveBeenCalledWith(
      { kind: "sequence", side: "left", index: 1 },
      { clientX: 7, clientY: 8, currentTarget: a },
    );
    drag.over(a, 0, 0);
    drag.drop();
    expect(zone.over).toHaveBeenCalledTimes(1);
    expect(zone.drop).toHaveBeenCalledTimes(1);
  });

  it("drops nowhere when let go over no zone", () => {
    const { a } = page();
    const drag = dragChannel();
    const zone = spyZone();
    drag.accept(a, zone);
    drag.begin(BEAD);
    drag.over(null, 0, 0);
    drag.drop();
    expect(zone.drop).not.toHaveBeenCalled();
  });

  it("cancels a drag, telling the zone it was over that it has left", () => {
    const { a } = page();
    const drag = dragChannel();
    const zone = spyZone();
    drag.accept(a, zone);
    drag.cancel();
    drag.begin(BEAD);
    drag.over(a, 0, 0);
    drag.cancel();
    expect(zone.leave).toHaveBeenCalledTimes(1);
    drag.drop();
    expect(zone.drop).not.toHaveBeenCalled();
  });

  it("starts each drag over nothing, and keeps each channel's zones to itself", () => {
    const { a } = page();
    const one = dragChannel();
    const two = dragChannel();
    const zone = spyZone();
    one.accept(a, zone);
    one.begin(BEAD);
    one.over(a, 0, 0);
    one.begin(BEAD);
    one.drop();
    expect(zone.drop).not.toHaveBeenCalled();
    two.begin(BEAD);
    two.over(a, 0, 0);
    expect(zone.over).toHaveBeenCalledTimes(1);
  });

  it("gives the outline the zone it is over shows, if any", () => {
    const { a, b } = page();
    const drag = dragChannel();
    const look: Outline = { d: "M0 0", box: { x0: 0, y0: 0, x1: 1, y1: 1 }, hold: [0, 0] };
    const outline = vi.fn(() => look);
    drag.accept(a, { ...spyZone(), outline });
    drag.accept(b, spyZone());
    expect(drag.over(a, 0, 0)).toBeUndefined();
    drag.begin(BEAD);
    expect(drag.over(a, 0, 0)).toBe(look);
    expect(outline).toHaveBeenCalledWith(BEAD);
    expect(drag.over(b, 0, 0)).toBeUndefined();
    expect(drag.over(null, 0, 0)).toBeUndefined();
  });
});
