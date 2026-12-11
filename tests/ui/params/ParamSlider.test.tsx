import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ParamSlider } from "../../../src/ui/params/ParamSlider";
import { stepSpec } from "../../../src/ui/params/sliders";
import { renderInDesigner } from "../../support/designer";

describe("ParamSlider", () => {
  it("labels the slider and reads out its value", () => {
    renderInDesigner(
      <ParamSlider spec={stepSpec({ innermost: false })} id="s" stored={0.25} onSet={vi.fn()} />,
    );
    const slider = screen.getByLabelText("Step ↑ raised ↓ dropped");
    expect(slider.getAttribute("id")).toBe("s");
    expect([slider.getAttribute("min"), slider.getAttribute("max")]).toEqual(["-1", "1"]);
    expect(screen.getByRole("status").textContent).toBe("↑ 1⁄4″");
  });

  it("shows the innermost step as a depth and stores it as a drop", () => {
    const onSet = vi.fn();
    renderInDesigner(
      <ParamSlider spec={stepSpec({ innermost: true })} id="s" stored={-0.125} onSet={onSet} />,
    );
    const slider = screen.getByLabelText("Below board face");
    expect(slider.getAttribute("value")).toBe("0.125");
    fireEvent.change(slider, { target: { value: "0.5" } });
    expect(onSet).toHaveBeenCalledWith({ step: -0.5 });
  });

  it("starts a new undo step when it is pressed", () => {
    const { dispatch } = renderInDesigner(
      <ParamSlider spec={stepSpec({ innermost: false })} id="s" stored={0} onSet={vi.fn()} />,
    );
    fireEvent.pointerDown(screen.getByLabelText(/^Step/));
    expect(dispatch).toHaveBeenCalledWith({ type: "checkpoint" });
  });
});
