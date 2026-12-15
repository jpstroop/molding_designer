import type { JSX } from "react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { DragHandle } from "../../../src/ui/drag/dragPress";
import type { DragSourceEvents } from "../../../src/ui/drag/useDragSource";
import { useDragSource } from "../../../src/ui/drag/useDragSource";
import type { DesignerHarness } from "../../support/designer";
import { renderInDesigner } from "../../support/designer";
import { letGo } from "../../support/dragging";
import { moveOver } from "../../support/dragging";
import { press } from "../../support/dragging";
import { PRESS_AT } from "../../support/dragging";
import { nth } from "../../support/queries";

function Source({
  handle,
  events,
  onClick,
}: {
  readonly handle: DragHandle;
  readonly events: DragSourceEvents | undefined;
  readonly onClick: (dragged: boolean) => void;
}): JSX.Element {
  const drag = useDragSource({ kind: "palette", elementType: "cove" }, handle, events);
  return (
    <button
      type="button"
      onPointerDown={drag.onPointerDown}
      onClick={(ev) => {
        onClick(drag.dragged(ev));
      }}
    >
      Cove
    </button>
  );
}

function setup(
  handle: DragHandle,
  events?: DragSourceEvents,
): DesignerHarness & {
  readonly onClick: ReturnType<typeof vi.fn<(dragged: boolean) => void>>;
} {
  const onClick = vi.fn<(dragged: boolean) => void>();
  const harness = renderInDesigner(
    <article aria-label="Card">
      <Source handle={handle} events={events} onClick={onClick} />
    </article>,
  );
  return { ...harness, onClick };
}

describe("useDragSource", () => {
  it("drags from a press with the main button, telling the source as it starts and ends", () => {
    const events = { onStart: vi.fn(), onEnd: vi.fn() };
    setup("tile", events);
    const button = screen.getByRole("button");
    const capture = vi.spyOn(button, "setPointerCapture");
    press(button);
    expect(capture).toHaveBeenCalledWith(1);
    moveOver(null);
    expect(events.onStart).toHaveBeenCalledTimes(1);
    expect(events.onEnd).not.toHaveBeenCalled();
    letGo();
    expect(events.onEnd).toHaveBeenCalledTimes(1);
  });

  it("picks a source up at the press, unless a finger has to hold it first", () => {
    const onPickUp = vi.fn();
    setup("tile", { onPickUp });
    const tile = screen.getByRole("button");
    press(tile, "touch");
    letGo();
    expect(onPickUp).not.toHaveBeenCalled();
    press(tile, "pen");
    expect(onPickUp).toHaveBeenCalledTimes(1);
    letGo();
    setup("grip", { onPickUp });
    press(nth(screen.getAllByRole("button"), 1), "touch");
    expect(onPickUp).toHaveBeenCalledTimes(2);
    letGo();
  });

  it("ignores another button and a second finger", () => {
    const events = { onPickUp: vi.fn(), onStart: vi.fn(), onEnd: vi.fn() };
    setup("tile", events);
    const button = screen.getByRole("button");
    fireEvent.pointerDown(button, { pointerId: 1, isPrimary: true, button: 2 });
    fireEvent.pointerDown(button, { pointerId: 1, isPrimary: false, button: 0 });
    moveOver(null);
    letGo();
    expect(events.onPickUp).not.toHaveBeenCalled();
    expect(events.onStart).not.toHaveBeenCalled();
  });

  it("tells a click ending a drag from a click, but not a keyboard's click after one", () => {
    const { onClick } = setup("tile");
    const button = screen.getByRole("button");
    press(button);
    letGo();
    fireEvent.click(button, { detail: 1 });
    press(button);
    moveOver(button);
    letGo();
    fireEvent.click(button, { detail: 1 });
    fireEvent.click(button, { detail: 0 });
    press(button);
    letGo();
    fireEvent.click(button, { detail: 1 });
    expect(onClick.mock.calls).toEqual([[false], [true], [false], [false]]);
  });

  it("shows a palette element as itself and a grip as its card", () => {
    setup("tile");
    press(screen.getByRole("button"));
    moveOver(null);
    expect(document.querySelector(".drag-ghost > button")).not.toBeNull();
    letGo();
    setup("grip");
    press(nth(screen.getAllByRole("button"), 1));
    moveOver(null, PRESS_AT.x, PRESS_AT.y + 40);
    expect(document.querySelector(".drag-ghost > article")).not.toBeNull();
    letGo();
  });

  it("shows a grip outside a card as itself", () => {
    const onClick = vi.fn();
    renderInDesigner(<Source handle="grip" events={undefined} onClick={onClick} />);
    press(screen.getByRole("button"));
    moveOver(null);
    expect(document.querySelector(".drag-ghost > button")).not.toBeNull();
    letGo();
  });
});
