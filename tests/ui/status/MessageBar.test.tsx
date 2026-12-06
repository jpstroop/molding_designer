import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { MESSAGE_MS } from "../../../src/ui/status/MessageBar";
import { MessageBar } from "../../../src/ui/status/MessageBar";

afterEach(() => {
  vi.useRealTimers();
});

describe("MessageBar", () => {
  it("shows nothing without a message", () => {
    render(<MessageBar message={undefined} onDismiss={vi.fn()} />);
    expect(screen.getByRole("status").textContent).toBe("");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("lets a message that isn't an error fade after a while", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    const { unmount } = render(
      <MessageBar message={{ text: "Opened.", error: false }} onDismiss={onDismiss} />,
    );
    expect(screen.getByRole("status").className).toBe("status level-ok");
    expect(screen.queryByRole("button")).toBeNull();
    act(() => {
      vi.advanceTimersByTime(MESSAGE_MS - 1);
    });
    expect(onDismiss).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onDismiss).toHaveBeenCalledOnce();
    unmount();
  });

  it("keeps an error until it is dismissed", () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<MessageBar message={{ text: "Could not.", error: true }} onDismiss={onDismiss} />);
    expect(screen.getByRole("status").className).toBe("status level-err");
    act(() => {
      vi.advanceTimersByTime(MESSAGE_MS * 2);
    });
    expect(onDismiss).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
