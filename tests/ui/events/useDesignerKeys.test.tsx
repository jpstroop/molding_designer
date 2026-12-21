import { fireEvent } from "@testing-library/react";
import { renderHook } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Mock } from "vitest";
import { vi } from "vitest";
import { useDesignerKeys } from "../../../src/ui/events/useDesignerKeys";
import type { DesignerAction } from "../../../src/ui/state/designer";

afterEach(() => {
  document.body.replaceChildren();
});

function keys(active = true): {
  dispatch: Mock<(action: DesignerAction) => void>;
  unmount: () => void;
} {
  const dispatch = vi.fn<(action: DesignerAction) => void>();
  const { unmount } = renderHook(() => {
    useDesignerKeys(dispatch, active);
  });
  return { dispatch, unmount };
}

function press(target: Element, init: KeyboardEventInit): boolean {
  return fireEvent.keyDown(target, init);
}

function field(): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "text";
  document.body.append(input);
  return input;
}

describe("useDesignerKeys", () => {
  it("deselects with Escape, leaving the key to the page", () => {
    const { dispatch } = keys();
    expect(press(document.body, { key: "Escape" })).toBe(true);
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "deselect" });
  });

  it("removes the selected element with a plain Delete or Backspace", () => {
    const { dispatch } = keys();
    expect(press(document.body, { key: "Delete" })).toBe(false);
    expect(press(document.body, { key: "Backspace" })).toBe(false);
    expect(press(document.body, { key: "Backspace", metaKey: true })).toBe(true);
    expect(dispatch.mock.calls).toEqual([
      [{ type: "removeSelected" }],
      [{ type: "removeSelected" }],
    ]);
  });

  it("undoes and redoes", () => {
    const { dispatch } = keys();
    expect(press(document.body, { key: "z", metaKey: true })).toBe(false);
    expect(press(document.body, { key: "y", ctrlKey: true })).toBe(false);
    expect(dispatch.mock.calls).toEqual([[{ type: "undo" }], [{ type: "redo" }]]);
  });

  it("leaves every key alone while a view is shown in the designer's place", () => {
    const { dispatch } = keys(false);
    for (const key of ["Escape", "Delete", "Backspace"]) {
      expect(press(document.body, { key })).toBe(true);
    }
    press(document.body, { key: "z", metaKey: true });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("leaves other keys alone", () => {
    const { dispatch } = keys();
    expect(press(document.body, { key: "a" })).toBe(true);
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("leaves every key alone while typing or in an open dialog", () => {
    const { dispatch } = keys();
    const input = field();
    for (const key of ["Escape", "Delete", "Backspace"]) press(input, { key });
    press(input, { key: "z", metaKey: true });
    const dialog = document.createElement("dialog");
    dialog.setAttribute("open", "");
    const button = document.createElement("button");
    dialog.append(button);
    document.body.append(dialog);
    press(button, { key: "Escape" });
    press(button, { key: "Delete" });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("stops listening once it is gone", () => {
    const { dispatch, unmount } = keys();
    unmount();
    press(document.body, { key: "Escape" });
    expect(dispatch).not.toHaveBeenCalled();
  });
});
