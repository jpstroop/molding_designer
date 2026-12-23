import { fireEvent } from "@testing-library/react";
import { act } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElement } from "../../../src/core/element";
import { CENTER_ID } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import type { CenterSource } from "../../../src/core/sides";
import type { NamingNote } from "../../../src/core/naming/notes";
import type { DragSource } from "../../../src/ui/drag/dragSource";
import type { DesignerHarness } from "../../support/designer";
import { renderInDesigner } from "../../support/designer";
import { createElement } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import { ONE_SIDED } from "../../../src/core/sides";
import { CenterCard } from "../../../src/ui/sequence/CenterCard";
import { centerNotes } from "../../../src/ui/sequence/CenterCard";
import { centerAccepts } from "../../../src/ui/sequence/CenterCard";

function card(
  c: ProfileElement,
  selected = false,
  dragging?: DragSource,
  folded = false,
  notes: ReadonlyArray<NamingNote> = [],
): DesignerHarness {
  const accepts = (s: CenterSource): boolean => s.kind === "side" || s.type !== "ogee";
  const harness = renderInDesigner(
    <CenterCard c={c} notes={notes} selected={selected} folded={folded} accepts={accepts} />,
  );
  if (dragging !== undefined) harness.drag.begin(dragging);
  return harness;
}

describe("CenterCard", () => {
  it("offers only the symmetric elements, and changes the type", () => {
    const { dispatch } = card(NO_CENTER);
    const select = screen.getByLabelText("Element");
    expect([...select.querySelectorAll("option")].map((o) => o.textContent)).toEqual([
      "Fillet",
      "Bead",
      "Astragal",
      "Flute",
      "Gothic bead",
    ]);
    fireEvent.change(select, { target: { value: "flute" } });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "updateCenter", patch: { type: "flute" } });
    const calls = dispatch.mock.calls.length;
    fireEvent.change(select, { target: { value: "ogee" } });
    expect(dispatch.mock.calls.length).toBe(calls);
  });

  it("sets a fillet's width down to nothing, with a checkpoint for undo", () => {
    const { dispatch } = card(NO_CENTER);
    const width = screen.getByLabelText("Width");
    expect(width.getAttribute("min")).toBe("0");
    expect(screen.getByText("0″")).toBeTruthy();
    fireEvent.pointerDown(width);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "checkpoint" });
    fireEvent.change(width, { target: { value: "0.5" } });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "updateCenter", patch: { w: 0.5 } });
    expect(screen.queryByLabelText(/soft/)).toBeNull();
  });

  it("makes an astragal soft or not, and is selected by a click", () => {
    const { dispatch } = card(patchCenter(NO_CENTER, { type: "astragal" }), true);
    const article = screen.getByRole("article", { name: "Center Astragal" });
    expect(article.getAttribute("aria-current")).toBe("true");
    expect(screen.getByLabelText("Fillet width")).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/soft/));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "updateCenter", patch: { mod: "soft" } });
    fireEvent.click(article);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: CENTER_ID });
  });

  it("turns softness off again and is selected on focus", () => {
    const { dispatch } = card(
      patchCenter(patchCenter(NO_CENTER, { type: "astragal" }), { mod: "soft" }),
    );
    const article = screen.getByRole("article", { name: "Center Astragal" });
    expect(article.getAttribute("aria-current")).toBeNull();
    fireEvent.click(screen.getByLabelText(/soft/));
    expect(dispatch.mock.calls[1]).toStrictEqual([
      { type: "updateCenter", patch: { mod: undefined } },
    ]);
    fireEvent.focus(article);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: CENTER_ID });
  });

  it("takes a card or palette element it accepts as the center element, outlined while over it", () => {
    const { dispatch, drag } = card(NO_CENTER, false, { kind: "sequence", side: "left", index: 1 });
    const article = screen.getByRole("article");
    expect(article.getAttribute("data-drop")).toBe("center");
    act(() => {
      drag.over(article.querySelector("select"), 1, 2);
    });
    expect(article.className).toContain("over");
    act(() => {
      drag.over(null, 1, 2);
    });
    expect(article.className).not.toContain("over");
    act(() => {
      drag.over(article, 1, 2);
    });
    act(() => {
      drag.drop();
    });
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "center",
      source: { kind: "side", side: "left", index: 1 },
    });
    expect(article.className).not.toContain("over");
  });

  it("refuses what it doesn't accept", () => {
    const { dispatch, drag } = card(NO_CENTER, false, { kind: "palette", elementType: "ogee" });
    const article = screen.getByRole("article");
    act(() => {
      drag.over(article, 1, 2);
    });
    expect(article.className).not.toContain("over");
    act(() => {
      drag.drop();
    });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("folds to its name and sizes, still selected by a click and taking drops", () => {
    const { dispatch, drag } = card(
      patchCenter(NO_CENTER, { type: "bead", w: 0.25 }),
      true,
      { kind: "sequence", side: "left", index: 0 },
      true,
    );
    const article = screen.getByRole("article", { name: "Center Bead" });
    expect(article.getAttribute("aria-current")).toBe("true");
    expect(article.className).toBe("card center folded selected");
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe("Bead B");
    expect(article.querySelector(".brief")?.textContent).toBe("Width 1⁄4″ · Height 1⁄8″");
    expect(article.querySelector(".brief-sizes")?.textContent).toBe("Width 1⁄4″ · Height 1⁄8″");
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("slider")).toBeNull();
    fireEvent.click(article);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: CENTER_ID });
    act(() => {
      drag.over(article, 1, 2);
      drag.drop();
    });
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "center",
      source: { kind: "side", side: "left", index: 0 },
    });
  });
});

describe("CenterCard's notes", () => {
  const NOTE: NamingNote = {
    level: "warn",
    text: "Too deep.",
    fix: { label: "Raise it", patch: { h: 0.125 } },
  };
  const FLUTE = patchCenter(NO_CENTER, { type: "flute" });

  it("lists them, and applies a fix to the center element", () => {
    const { dispatch } = card(FLUTE, false, undefined, false, [NOTE]);
    expect(screen.getByRole("listitem").textContent).toBe("!Too deep.Raise it");
    fireEvent.click(screen.getByRole("button", { name: "Raise it" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "updateCenter", patch: { h: 0.125 } });
  });

  it("counts them when folded, and shows no list without any", () => {
    const { rerender } = card(FLUTE, false, undefined, true, [NOTE]);
    expect(screen.getByRole("article").querySelector(".brief-notes")?.textContent).toBe(
      " · ! 1 note",
    );
    rerender(
      <CenterCard c={FLUTE} notes={[]} selected={false} folded={false} accepts={() => true} />,
    );
    expect(screen.queryByRole("list")).toBeNull();
  });
});

describe("centerNotes", () => {
  it("gives a center element's own notes, and none without a center element", () => {
    const left = createElements([{ type: "bead" }]);
    const center = createElement({ type: "flute", w: 0.25, h: 0.25 }, CENTER_ID);
    const noted = centerNotes({ left, right: { ...ONE_SIDED, mirror: true, center } });
    expect(noted.map((n) => n.fix?.patch)).toEqual([{ h: 0.125 }]);
    expect(centerNotes({ left, right: { ...ONE_SIDED, mirror: true } })).toEqual([]);
  });
});

describe("centerAccepts", () => {
  it("accepts what can go on the profile's center line", () => {
    const left = createElements([{ type: "bead" }, { type: "ogee" }]);
    const accepts = centerAccepts({ left, right: { ...ONE_SIDED, mirror: true } });
    expect(accepts({ kind: "side", side: "left", index: 0 })).toBe(true);
    expect(accepts({ kind: "side", side: "left", index: 1 })).toBe(false);
    expect(accepts({ kind: "new", type: "flute" })).toBe(true);
    expect(accepts({ kind: "new", type: "ogee" })).toBe(false);
  });
});
