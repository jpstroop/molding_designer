import { act } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { JSX } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { useCoarsePointer } from "../../../src/ui/drawing/useCoarsePointer";
import { pointerMedia } from "../../support/pointerMedia";

function Pointer(): JSX.Element {
  return <p>{useCoarsePointer() ? "coarse" : "fine"}</p>;
}

describe("useCoarsePointer", () => {
  it("is false for a fine pointer", () => {
    render(<Pointer />);
    expect(screen.getByText("fine")).toBeDefined();
  });

  it("is true for a coarse pointer, and follows the pointer as it changes", () => {
    const media = pointerMedia(true);
    const { unmount } = render(<Pointer />);
    expect(screen.getByText("coarse")).toBeDefined();
    act(() => {
      media.change(false);
    });
    expect(screen.getByText("fine")).toBeDefined();
    act(() => {
      media.change(true);
    });
    expect(screen.getByText("coarse")).toBeDefined();
    expect(media.listeners()).toBe(1);
    unmount();
    expect(media.listeners()).toBe(0);
  });
});
