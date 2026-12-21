import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { NamingNote } from "../../../src/core/naming/notes";
import { loudNotes } from "../../../src/ui/sequence/NoteList";
import { NOTE_MARK } from "../../../src/ui/sequence/NoteList";
import { NoteCount } from "../../../src/ui/sequence/NoteList";
import { NoteList } from "../../../src/ui/sequence/NoteList";
import { renderInDesigner } from "../../support/designer";
import { nth } from "../../support/queries";

describe("NOTE_MARK", () => {
  it("marks warnings with ! and other notes with i", () => {
    expect(NOTE_MARK).toEqual({ warn: "!", info: "i" });
  });
});

const WARN: NamingNote = { level: "warn", text: "Can’t be cut." };
const FIXABLE: NamingNote = { level: "info", text: "Deep.", fix: { label: "Fix", patch: {} } };
const QUIET: NamingNote = { level: "info", text: "Read as a flute." };

describe("loudNotes", () => {
  it("keeps warnings and notes with a fix", () => {
    expect(loudNotes([QUIET, WARN, FIXABLE])).toEqual([WARN, FIXABLE]);
  });
});

describe("NoteCount", () => {
  it("counts the notes with the worst level's mark, and shows nothing for none", () => {
    const { container, rerender } = render(<NoteCount loud={[FIXABLE]} />);
    expect(container.innerHTML).toBe('<span class="brief-notes level-info"> · i 1 note</span>');
    rerender(<NoteCount loud={[FIXABLE, WARN]} />);
    expect(container.textContent).toBe(" · ! 2 notes");
    rerender(<NoteCount loud={[]} />);
    expect(container.innerHTML).toBe("");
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

  it("links a note on a spot that can't be cut to the About page on its cause", () => {
    const { dispatch } = renderInDesigner(
      <NoteList
        notes={[
          { level: "warn", text: "No wood.", cause: "wood" },
          { level: "warn", text: "No width.", cause: "groove" },
        ]}
        onFix={vi.fn()}
      />,
    );
    expect(screen.getAllByRole("listitem").map((i) => i.textContent)).toEqual([
      "!No wood. Why?",
      "!No width. Why?",
    ]);
    const links = screen.getAllByRole("link", { name: "Why?" });
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["#about-wall", "#about-groove"]);
    fireEvent.click(nth(links, 1));
    expect(dispatch).toHaveBeenCalledExactlyOnceWith({ type: "about", section: "groove" });
  });
});
