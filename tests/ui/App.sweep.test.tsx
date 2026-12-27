import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { JSONObject } from "dtaw-common/core";
import { App } from "../../src/ui/App";
import { keep } from "../support/app";
import { ready } from "../support/app";
import { selectedCard } from "../support/app";
import { undoable } from "../support/app";

describe("App with the Sweep slider", () => {
  function card(): HTMLElement {
    const found = selectedCard();
    if (found === null) throw new Error("Nothing is selected.");
    return found;
  }

  function slider(label: string): HTMLInputElement {
    return within(card()).getByLabelText<HTMLInputElement>(label);
  }

  function readout(label: string): string | null | undefined {
    return slider(label).parentElement?.querySelector("output")?.textContent;
  }

  function slide(label: string, ...values: ReadonlyArray<string>): void {
    fireEvent.pointerDown(slider(label));
    for (const value of values) fireEvent.change(slider(label), { target: { value } });
  }

  function undo(): void {
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
  }

  function drawn(): string {
    return screen.getByRole("img", { name: /^Molding profile: / }).innerHTML;
  }

  async function open(second: JSONObject): Promise<void> {
    const elements = [{ type: "fillet" }, second];
    await keep("Swept", JSON.stringify({ format: "molding-profile", version: 3, elements }));
    render(<App />);
    fireEvent.click(await screen.findByRole("article", { name: /^02/ }));
  }

  it("changes the sizes along the same curve, back to those it had, as one undo step", async () => {
    await open({ type: "cove", width: 1, rise: 1 });
    const before = drawn();
    slide("Sweep", "80", "60");
    expect(readout("Sweep")).toBe("60°");
    expect(readout("Rise")).toBe("1⁄2″");
    expect(readout("Width")).toBe("≈7⁄8″");
    expect(drawn()).not.toBe(before);
    undo();
    expect(readout("Sweep")).toBe("90°");
    expect(undoable()).toBe(false);
    slide("Sweep", "45", "90");
    expect(readout("Width")).toBe("1″");
    expect(readout("Rise")).toBe("1″");
    expect(drawn()).toBe(before);
  });

  it("keeps the sweep when a size changes", async () => {
    await open({ type: "cove", width: 1, rise: 0.5, sweep: 60 });
    slide("Width", "0.5");
    expect(readout("Width")).toBe("1⁄2″");
    expect(readout("Rise")).toBe("1⁄2″");
    expect(readout("Sweep")).toBe("60°");
  });

  it("stops at the board face, marking only the sweep", async () => {
    await open({
      type: "ovolo",
      modifier: "back",
      width: 0.5,
      rise: 0.1875,
      sweep: 60,
      step: -0.25,
    });
    slide("Sweep", "90");
    expect(slider("Sweep").value).toBe("70");
    expect(readout("Sweep")).toBe("70° at the face");
    expect(readout("Width")).not.toMatch(/at the face/);
    expect(readout("Rise")).not.toMatch(/at the face/);
    undo();
    expect(readout("Sweep")).toBe("60°");
    expect(readout("Rise")).toBe("3⁄16″");
    expect(undoable()).toBe(false);
  });

  it("stops where a size would leave its slider's range", async () => {
    await open({ type: "ovolo", width: 1, rise: 0.125 });
    slide("Sweep", "30");
    expect(slider("Sweep").value).toBe("60");
    expect(readout("Sweep")).toBe("60°");
    expect(readout("Rise")).toBe("1⁄16″");
  });

  it("isn't there for a lying reverse ogee, which goes back to a full sweep", async () => {
    await ready();
    slide("Sweep", "60");
    expect(readout("Sweep")).toBe("60°");
    const modifier = within(card()).getByLabelText("Modifier");
    fireEvent.change(modifier, { target: { value: "lying" } });
    expect(within(card()).queryByLabelText("Sweep")).toBeNull();
    fireEvent.change(modifier, { target: { value: "" } });
    expect(readout("Sweep")).toBe("90°");
  });
});
