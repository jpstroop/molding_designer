import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { PromptDialog } from "../../src/ui/PromptDialog";
import { required } from "../support/queries";

const QUESTION = "Keep going?";

function prompt(onClose: () => void): HTMLDialogElement {
  render(
    <PromptDialog className="keep-going" labelledBy="keep-going-text" onClose={onClose}>
      <p id="keep-going-text">{QUESTION}</p>
      <button type="button">Yes</button>
    </PromptDialog>,
  );
  return required(screen.getByRole("dialog", { name: QUESTION }), HTMLDialogElement);
}

describe("PromptDialog", () => {
  it("opens as a narrow panel named by its labelling element, with its content in the body", () => {
    const dialog = prompt(() => undefined);
    expect(dialog.open).toBe(true);
    expect(dialog.className).toBe("dtaw-dialog dtaw-dialog-narrow keep-going");
    const body = required(dialog.firstElementChild, HTMLDivElement);
    expect(body.className).toBe("dtaw-dialog-body");
    expect(body.contains(screen.getByRole("button", { name: "Yes" }))).toBe(true);
  });

  it("closes through its owner on Escape, keeping the browser from closing it", () => {
    const onClose = vi.fn();
    const dialog = prompt(onClose);
    expect(fireEvent(dialog, new Event("cancel", { cancelable: true }))).toBe(false);
    expect(onClose).toHaveBeenCalledOnce();
    expect(dialog.open).toBe(true);
  });

  it("closes on a press outside the panel, but not on one inside it", () => {
    const onClose = vi.fn();
    const dialog = prompt(onClose);
    fireEvent.click(screen.getByText(QUESTION));
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledOnce();
  });
});
