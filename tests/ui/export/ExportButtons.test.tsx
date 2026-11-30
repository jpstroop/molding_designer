import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { buildProfile } from "../../../src/core/geometry/build";
import { ExportButtons } from "../../../src/ui/export/ExportButtons";
import { START } from "../../../src/ui/state/designer";

afterEach(() => {
  vi.restoreAllMocks();
});

function setup(empty: boolean): {
  saved: Array<{ readonly name: string; readonly type: string; readonly text: Promise<string> }>;
} {
  const saved: Array<{ name: string; type: string; text: Promise<string> }> = [];
  let blob: Blob | undefined;
  Object.defineProperty(URL, "createObjectURL", {
    value: (b: Blob) => {
      blob = b;
      return "blob:x";
    },
    configurable: true,
  });
  Object.defineProperty(URL, "revokeObjectURL", { value: () => undefined, configurable: true });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    if (blob !== undefined) saved.push({ name: this.download, type: blob.type, text: blob.text() });
  });
  render(<ExportButtons profile={buildProfile(START)} name="FILLET" code="F R F" empty={empty} />);
  return { saved };
}

describe("ExportButtons", () => {
  it("prints the template", () => {
    setup(false);
    const print = vi.fn();
    Object.defineProperty(window, "print", { value: print, configurable: true });
    fireEvent.click(screen.getByRole("button", { name: "Print template" }));
    expect(print).toHaveBeenCalled();
  });

  it("downloads the outline as SVG and DXF, named after the code", async () => {
    const { saved } = setup(false);
    fireEvent.click(screen.getByRole("button", { name: "SVG" }));
    fireEvent.click(screen.getByRole("button", { name: "DXF" }));
    expect(saved.map((s) => [s.name, s.type])).toEqual([
      ["FRF.svg", "image/svg+xml"],
      ["FRF.dxf", "application/dxf"],
    ]);
    expect(await saved[0]?.text).toContain("<title>FILLET</title>");
    expect(await saved[1]?.text).toContain("POLYLINE");
  });

  it("is disabled for an empty profile", () => {
    setup(true);
    for (const b of screen.getAllByRole("button")) expect(b.hasAttribute("disabled")).toBe(true);
  });
});
