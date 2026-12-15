import type { JSX } from "react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Outline } from "../../../src/ui/drag/dragGhost";
import type { DropZone } from "../../../src/ui/drag/dropZone";
import { useDropZone } from "../../../src/ui/drag/dropZone";
import { renderInDesigner } from "../../support/designer";

function Zone({ zone }: { readonly zone: DropZone }): JSX.Element {
  const ref = useDropZone(zone);
  return (
    <div data-drop="test" ref={ref}>
      Zone
    </div>
  );
}

function spyZone(): DropZone {
  return { over: vi.fn(), leave: vi.fn(), drop: vi.fn() };
}

describe("useDropZone", () => {
  it("registers its element as a zone doing what the latest zone does, with the same ref", () => {
    const first = spyZone();
    const { drag, rerender } = renderInDesigner(<Zone zone={first} />);
    const el = screen.getByText("Zone");
    const accept = vi.spyOn(drag, "accept");
    const latest = spyZone();
    rerender(<Zone zone={latest} />);
    expect(accept).not.toHaveBeenCalled();
    drag.begin({ kind: "palette", elementType: "bead" });
    drag.over(el, 1, 2);
    drag.over(null, 1, 2);
    drag.over(el, 3, 4);
    drag.drop();
    expect(first.over).not.toHaveBeenCalled();
    expect(latest.over).toHaveBeenCalledTimes(2);
    expect(latest.leave).toHaveBeenCalledTimes(1);
    expect(latest.drop).toHaveBeenCalledWith(
      { kind: "palette", elementType: "bead" },
      { clientX: 3, clientY: 4, currentTarget: el },
    );
  });

  it("unregisters its element once unmounted", () => {
    const zone = spyZone();
    const { drag, result } = renderInDesigner(<Zone zone={zone} />);
    const el = screen.getByText("Zone");
    result.unmount();
    drag.begin({ kind: "palette", elementType: "bead" });
    drag.over(el, 1, 2);
    expect(zone.over).not.toHaveBeenCalled();
  });

  it("gives the outline the latest zone shows, or none", () => {
    const look: Outline = { d: "M0 0", box: { x0: 0, y0: 0, x1: 1, y1: 1 }, hold: [0, 0] };
    const { drag, rerender } = renderInDesigner(<Zone zone={spyZone()} />);
    const el = screen.getByText("Zone");
    drag.begin({ kind: "palette", elementType: "bead" });
    expect(drag.over(el, 1, 2)).toBeUndefined();
    rerender(<Zone zone={{ ...spyZone(), outline: () => look }} />);
    expect(drag.over(el, 1, 2)).toBe(look);
  });
});
