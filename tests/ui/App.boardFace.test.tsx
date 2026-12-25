import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { App } from "../../src/ui/App";
import { keep } from "../support/app";
import { ready } from "../support/app";
import { titles } from "../support/app";
import { undoable } from "../support/app";
import { dragOnto } from "../support/dragging";
import { nth } from "../support/queries";
import { queryRequired } from "../support/queries";

describe("App at the board face", () => {
  const PPI = 192;

  function step(): HTMLInputElement {
    const [card] = screen.getAllByRole("article", { current: true });
    if (card === undefined) throw new Error("Nothing is selected.");
    return within(card).getByLabelText<HTMLInputElement>(/^Step/);
  }

  function readout(slider: HTMLInputElement): string | null {
    return slider.parentElement?.querySelector("output")?.textContent ?? null;
  }

  function handle(which: string): Element {
    return queryRequired(document, `.handle-${which}`, SVGElement);
  }

  it("stops the Step slider at the face, marking it and the handle, until it comes back", async () => {
    await ready();
    fireEvent.pointerDown(step());
    fireEvent.change(step(), { target: { value: "0.75" } });
    expect(step().value).toBe("0.0625");
    expect(readout(step())).toBe("↑ 1⁄16″ at the face");
    expect(handle("step").getAttribute("class")).toBe("handle handle-step stopped");
    fireEvent.click(step());
    expect(readout(step())).toBe("↑ 1⁄16″ at the face");
    fireEvent.change(step(), { target: { value: "-0.25" } });
    expect(readout(step())).toBe("↓ 1⁄4″");
    expect(document.querySelector(".stop-bar")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(readout(step())).toBe("↑ 1⁄16″");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(readout(step())).toBe("↓ 1⁄16″");
    expect(undoable()).toBe(false);
  });

  it("stops the arrow keys at the face, adding no undo step for a press that can't move", async () => {
    await ready();
    fireEvent.change(step(), { target: { value: "0.0625" } });
    expect(readout(step())).toBe("↑ 1⁄16″");
    fireEvent.focus(step());
    fireEvent.change(step(), { target: { value: "0.125" } });
    expect(step().value).toBe("0.0625");
    expect(readout(step())).toBe("↑ 1⁄16″ at the face");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(undoable()).toBe(false);
  });

  it.each(["mouse", "touch"])(
    "stops the step handle dragged by %s, as one undo step",
    async (pointerType) => {
      await ready();
      const svg = screen.getByRole("img", { name: /^Molding profile: / });
      const at = (clientY: number): PointerEventInit => ({
        pointerType,
        button: 0,
        clientX: 0,
        clientY,
      });
      fireEvent.pointerDown(handle("step"), at(500));
      fireEvent.pointerMove(svg, at(500 + PPI / 8));
      fireEvent.pointerMove(svg, at(100));
      fireEvent.pointerUp(svg, at(100));
      expect(step().value).toBe("0.0625");
      expect(handle("step").getAttribute("class")).toMatch(/stopped/);
      fireEvent.click(screen.getByRole("button", { name: "Undo" }));
      expect(readout(step())).toBe("↓ 1⁄16″");
      expect(undoable()).toBe(false);
    },
  );

  it("stops the size slider and the resize handles at the face", async () => {
    await keep(
      "Low",
      JSON.stringify({
        format: "molding-profile",
        version: 3,
        elements: [
          { type: "bead", width: 1, height: 0.0625, step: -0.25 },
          { type: "fillet" },
        ].reverse(),
      }),
    );
    render(<App />);
    fireEvent.click(await screen.findByRole("article", { name: /^02/ }));
    const card = within(screen.getByRole("article", { current: true }));
    const height = card.getByLabelText<HTMLInputElement>("Height");
    fireEvent.change(height, { target: { value: "0.5" } });
    expect(height.value).toBe("0.25");
    expect(readout(height)).toBe("1⁄4″ at the face");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    const svg = screen.getByRole("img", { name: /^Molding profile: / });
    const corner = queryRequired(
      document,
      '[class*="handle-bottom-right"], [class*="handle-top-right"]',
      SVGElement,
    );
    const up = corner.getAttribute("class")?.includes("top") === true ? -1 : 1;
    fireEvent.pointerDown(corner, { button: 0, clientX: 0, clientY: 0 });
    fireEvent.pointerMove(svg, { clientX: 0, clientY: up * PPI });
    expect(Number(height.value)).toBeLessThanOrEqual(0.25);
    expect(readout(height)).toMatch(/at the face$/);
    expect(readout(card.getByLabelText<HTMLInputElement>("Width"))).toMatch(/at the face$/);
  });

  it("starts a palette element at the face, with its lowered step, as one undo step", async () => {
    await ready();
    fireEvent.click(screen.getByRole("article", { name: /^01/ }));
    fireEvent.click(screen.getByRole("button", { name: "Bead B" }));
    expect(titles()[1]).toBe("02 QUIRK BEAD QB");
    expect(readout(step())).toBe("↓ 1⁄16″");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(titles()).toHaveLength(3);
  });

  it.each<readonly [string, () => void]>([
    [
      "Delete",
      (): void => {
        fireEvent.keyDown(window, { key: "Delete" });
      },
    ],
    [
      "the Remove button",
      (): void => {
        fireEvent.click(nth(screen.getAllByRole("button", { name: "Remove" }), 1));
      },
    ],
    [
      "the arrow toward the edge",
      (): void => {
        fireEvent.click(
          nth(screen.getAllByRole("button", { name: "Move toward the board edge" }), 1),
        );
      },
    ],
    [
      "dragging its card",
      (): void => {
        dragOnto(
          nth(screen.getAllByTitle("Drag to reorder"), 1),
          screen.getByText("Board edge · drop here to add at the edge"),
        );
      },
    ],
  ])("lowers what %s leaves above the face, as one undo step", async (_, take) => {
    await ready();
    const card = (at: number): HTMLElement => nth(screen.getAllByRole("article"), at);
    fireEvent.click(card(2));
    fireEvent.change(step(), { target: { value: "0.5" } });
    expect(readout(step())).toBe("↑ 1⁄2″");
    fireEvent.click(card(1));
    take();
    fireEvent.click(card(1));
    expect(readout(step())).toBe("↑ 1⁄16″");
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(titles()).toHaveLength(3);
    fireEvent.click(card(2));
    expect(readout(step())).toBe("↑ 1⁄2″");
  });
});
