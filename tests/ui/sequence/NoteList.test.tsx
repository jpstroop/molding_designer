import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { NOTE_MARK } from "../../../src/ui/sequence/NoteList";
import { NoteList } from "../../../src/ui/sequence/NoteList";

describe("NOTE_MARK", () => {
  it("marks warnings with ! and other notes with i", () => {
    expect(NOTE_MARK).toEqual({ warn: "!", info: "i" });
  });
});

describe("NoteList", () => {
  it("lists each note with its mark, and applies a fix without passing the click on", () => {
    const onFix = vi.fn();
    const outer = vi.fn();
    render(
      <div onClick={outer}>
        <NoteList
          notes={[
            { level: "warn", text: "Too tall.", fix: { label: "Lower it", patch: { h: 0.25 } } },
            { level: "info", text: "Read as a flute." },
          ]}
          onFix={onFix}
        />
      </div>,
    );
    const items = screen.getAllByRole("listitem");
    expect(items.map((i) => i.textContent)).toEqual(["!Too tall.Lower it", "iRead as a flute."]);
    expect(items.map((i) => i.className)).toEqual(["note level-warn", "note level-info"]);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Lower it" }));
    expect(onFix).toHaveBeenCalledWith({ h: 0.25 });
    expect(outer).not.toHaveBeenCalled();
  });
});
