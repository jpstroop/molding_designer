import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { ExportButtons } from "../../../src/ui/export/ExportButtons";

afterEach(() => {
  vi.restoreAllMocks();
});

function setup(empty = false): { onOptions: ReturnType<typeof vi.fn> } {
  const onOptions = vi.fn();
  render(
    <ExportButtons
      opts={DEFAULT_NAMING_OPTIONS}
      onOptions={onOptions}
      json='{"code": "QOB"}'
      code="Q O B"
      empty={empty}
    />,
  );
  return { onOptions };
}

describe("ExportButtons", () => {
  it("passes naming option changes on", () => {
    const { onOptions } = setup();
    fireEvent.click(screen.getByLabelText(/Left-handed plane/));
    expect(onOptions).toHaveBeenCalledWith({ left: true });
  });

  it("prints the template", () => {
    setup();
    const print = vi.fn();
    Object.defineProperty(window, "print", { value: print, configurable: true });
    fireEvent.click(screen.getByRole("button", { name: "Print template" }));
    expect(print).toHaveBeenCalled();
  });

  it("saves the profile as JSON named after the code", async () => {
    setup();
    let blob: Blob | undefined;
    Object.defineProperty(URL, "createObjectURL", {
      value: (b: Blob) => {
        blob = b;
        return "blob:x";
      },
      configurable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", { value: () => undefined, configurable: true });
    const names: Array<string> = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    fireEvent.click(screen.getByRole("button", { name: "Save JSON" }));
    expect(names).toEqual(["QOB.json"]);
    expect(blob?.type).toBe("application/json");
    expect(await blob?.text()).toBe('{"code": "QOB"}');
  });

  it("disables printing and saving for an empty profile", () => {
    setup(true);
    expect(screen.getByRole("button", { name: "Print template" }).hasAttribute("disabled")).toBe(
      true,
    );
    expect(screen.getByRole("button", { name: "Save JSON" }).hasAttribute("disabled")).toBe(true);
  });
});
