import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { createElements } from "../../../src/core/element";
import { ONE_SIDED } from "../../../src/core/sides";
import { isPrintable } from "../../../src/ui/export/PrintButton";
import { PrintButton } from "../../../src/ui/export/PrintButton";

function standIn(): ReadonlyArray<string> {
  const calls: Array<string> = [];
  Object.defineProperty(window, "print", {
    value: () => {
      calls.push("print");
    },
    configurable: true,
  });
  return calls;
}

describe("isPrintable", () => {
  it("is true for a profile with an element, and false for an empty one", () => {
    expect(isPrintable({ left: createElements([{ type: "bead" }]), right: ONE_SIDED })).toBe(true);
    expect(isPrintable({ left: [], right: ONE_SIDED })).toBe(false);
  });
});

describe("PrintButton", () => {
  it("prints the template, unless there is nothing to print", () => {
    const calls = standIn();
    const { rerender } = render(<PrintButton printable />);
    const button = screen.getByRole<HTMLButtonElement>("button", { name: "Print template" });
    fireEvent.click(button);
    expect(calls).toEqual(["print"]);
    rerender(<PrintButton printable={false} />);
    expect(button.disabled).toBe(true);
  });

  it("calls onPrint before printing", () => {
    const calls = standIn();
    const onPrint = vi.fn(() => {
      expect(calls).toEqual([]);
    });
    render(<PrintButton printable onPrint={onPrint} />);
    fireEvent.click(screen.getByRole("button", { name: "Print template" }));
    expect(onPrint).toHaveBeenCalledOnce();
    expect(calls).toEqual(["print"]);
  });
});
