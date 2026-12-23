import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { MarksCheckbox } from "../../../src/ui/drawing/MarksCheckbox";

describe("MarksCheckbox", () => {
  it.each([true, false])("is checked while the marks are shown, and asks to flip %s", (marks) => {
    const onMarks = vi.fn();
    render(<MarksCheckbox marks={marks} onMarks={onMarks} />);
    const box = screen.getByRole<HTMLInputElement>("checkbox", {
      name: "Show ends, chord and numbers",
    });
    expect(box.checked).toBe(marks);
    fireEvent.click(box);
    expect(onMarks.mock.calls).toEqual([[!marks]]);
  });
});
