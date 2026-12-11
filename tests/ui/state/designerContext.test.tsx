import type { JSX } from "react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { useDesigner } from "../../../src/ui/state/designerContext";
import { useSelect } from "../../../src/ui/state/designerContext";
import { renderInDesigner } from "../../support/designer";

function Picker(): JSX.Element {
  const select = useSelect(4);
  return (
    <button type="button" onClick={select}>
      Pick
    </button>
  );
}

function Bare(): JSX.Element {
  useDesigner();
  return <p>Never</p>;
}

describe("useSelect", () => {
  it("selects its element through the designer's dispatch", () => {
    const { dispatch } = renderInDesigner(<Picker />);
    fireEvent.click(screen.getByRole("button", { name: "Pick" }));
    expect(dispatch).toHaveBeenCalledWith({ type: "select", id: 4 });
  });
});

describe("useDesigner", () => {
  it("fails with a clear error outside the designer", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() => render(<Bare />)).toThrow(/needs a DesignerContext/);
    vi.restoreAllMocks();
  });
});
