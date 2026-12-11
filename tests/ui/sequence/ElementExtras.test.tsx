import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import type { ElementPatch } from "../../../src/core/element";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import { ElementExtras } from "../../../src/ui/sequence/ElementExtras";

function extras(input: ProfileElementInput): {
  onSet: Mock<(patch: ElementPatch) => void>;
  container: HTMLElement;
} {
  const onSet = vi.fn<(patch: ElementPatch) => void>();
  const { container } = render(<ElementExtras e={createElement(input, 7)} onSet={onSet} />);
  return { onSet, container };
}

describe("ElementExtras", () => {
  it("sets the modifier and ignores an unknown one", () => {
    const { onSet } = extras({ type: "ovolo" });
    const select = screen.getByLabelText("Modifier");
    fireEvent.change(select, { target: { value: "back" } });
    expect(onSet).toHaveBeenLastCalledWith({ mod: "back" });
    const odd = document.createElement("option");
    odd.value = "odd";
    select.appendChild(odd);
    fireEvent.change(select, { target: { value: "odd" } });
    expect(onSet).toHaveBeenCalledTimes(1);
  });

  it("shows a modifier and clears it with none", () => {
    const { onSet } = extras({ type: "cove", mod: "back" });
    const select = screen.getByLabelText("Modifier");
    expect(select).toHaveProperty("value", "back");
    fireEvent.change(select, { target: { value: "" } });
    expect(onSet.mock.lastCall).toStrictEqual([{ mod: undefined }]);
  });

  it("toggles an astragal's inner fillet", () => {
    const { onSet } = extras({ type: "astragal" });
    fireEvent.click(screen.getByLabelText("Inner fillet"));
    expect(onSet).toHaveBeenLastCalledWith({ innerFillet: false });
  });

  it("toggles citing a fillet", () => {
    const { onSet } = extras({ type: "fillet" });
    fireEvent.click(screen.getByLabelText("Cite in name"));
    expect(onSet).toHaveBeenLastCalledWith({ cite: false });
  });

  it("has nothing for a quirk", () => {
    const { container } = extras({ type: "quirk" });
    expect(container.querySelector(".extras")).toBeNull();
  });
});
