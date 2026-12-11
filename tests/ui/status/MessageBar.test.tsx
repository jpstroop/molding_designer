import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { StatusMessage } from "../../../src/ui/state/designer";
import { MESSAGE_MS } from "../../../src/ui/status/MessageBar";
import { MessageBar } from "../../../src/ui/status/MessageBar";
import { renderInDesigner } from "../../support/designer";

afterEach(() => {
  vi.useRealTimers();
});

const DISMISS = { type: "message", message: undefined };

describe("MessageBar", () => {
  it("shows nothing without a message", () => {
    renderInDesigner(<MessageBar message={undefined} />);
    expect(screen.getByRole("status").textContent).toBe("");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("lets a message that isn't an error fade after a while", () => {
    vi.useFakeTimers();
    const { dispatch, result } = renderInDesigner(
      <MessageBar message={{ text: "Opened.", error: false }} />,
    );
    expect(screen.getByRole("status").className).toBe("status level-ok");
    expect(screen.queryByRole("button")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(MESSAGE_MS - 1);
    });
    expect(dispatch).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(DISMISS);
    result.unmount();
  });

  it("keeps its timer when the page re-renders with the same message", () => {
    vi.useFakeTimers();
    const message: StatusMessage = { text: "Saved.", error: false };
    const { dispatch, rerender } = renderInDesigner(<MessageBar message={message} />);
    act(() => {
      vi.advanceTimersByTime(MESSAGE_MS - 1);
    });
    rerender(<MessageBar message={message} />);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(DISMISS);
  });

  it("keeps an error until it is dismissed", () => {
    vi.useFakeTimers();
    const { dispatch } = renderInDesigner(
      <MessageBar message={{ text: "Could not.", error: true }} />,
    );
    expect(screen.getByRole("status").className).toBe("status level-err");
    act(() => {
      vi.advanceTimersByTime(MESSAGE_MS * 2);
    });
    expect(dispatch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(dispatch).toHaveBeenCalledExactlyOnceWith(DISMISS);
  });
});
