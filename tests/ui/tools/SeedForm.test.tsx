import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { SeedForm } from "../../../src/ui/tools/SeedForm";

describe("SeedForm", () => {
  it("gives the typed code to onSeed on Start", () => {
    const onSeed = vi.fn();
    render(<SeedForm onSeed={onSeed} />);
    const field = screen.getByRole<HTMLInputElement>("textbox", { name: "Start from a code" });
    expect(field.placeholder).toBe("QOB");
    fireEvent.change(field, { target: { value: "QOB" } });
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(onSeed).toHaveBeenCalledExactlyOnceWith("QOB");
  });

  it("links its mark to the naming note, telling when it is followed", () => {
    const onFollowNote = vi.fn();
    render(<SeedForm onSeed={vi.fn()} onFollowNote={onFollowNote} />);
    const mark = screen.getByRole("link", { name: "About the names and codes" });
    expect(mark.getAttribute("href")).toBe("#naming-note");
    fireEvent.click(mark);
    expect(onFollowNote).toHaveBeenCalledOnce();
  });
});
