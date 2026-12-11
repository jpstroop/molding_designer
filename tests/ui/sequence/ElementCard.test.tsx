import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import type { Mock } from "vitest";
import type { Side } from "../../../src/core/sides";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElement } from "../../../src/core/element";
import type { NamingNote } from "../../../src/core/naming/whelan";
import { ElementCard } from "../../../src/ui/sequence/ElementCard";
import type { DesignerAction } from "../../../src/ui/state/designer";
import { renderInDesigner } from "../../support/designer";
import { nth } from "../../support/queries";
import { required } from "../../support/queries";

interface Options {
  readonly input?: ProfileElementInput;
  readonly side?: Side;
  readonly twoSided?: boolean;
  readonly k?: number;
  readonly count?: number;
  readonly notes?: ReadonlyArray<NamingNote>;
  readonly selected?: boolean;
  readonly collapsed?: boolean;
  readonly over?: boolean;
  readonly dragging?: boolean;
}

function card(o: Options = {}): {
  dispatch: Mock<(action: DesignerAction) => void>;
  onToggle: ReturnType<typeof vi.fn>;
  onDragStart: ReturnType<typeof vi.fn>;
  onDragOver: ReturnType<typeof vi.fn>;
  onDragLeave: ReturnType<typeof vi.fn>;
  onDrop: ReturnType<typeof vi.fn>;
  onDragEnd: ReturnType<typeof vi.fn>;
  article: HTMLElement;
} {
  const spies = {
    onToggle: vi.fn(),
    onDragStart: vi.fn(),
    onDragOver: vi.fn(),
    onDragLeave: vi.fn(),
    onDrop: vi.fn(),
    onDragEnd: vi.fn(),
  };
  const { dispatch } = renderInDesigner(
    <ElementCard
      e={createElement(o.input ?? { type: "ovolo" }, 7)}
      side={o.side ?? "left"}
      twoSided={o.twoSided ?? false}
      k={o.k ?? 1}
      count={o.count ?? 3}
      label="OVOLO"
      code="V"
      notes={o.notes ?? []}
      selected={o.selected ?? false}
      collapsed={o.collapsed ?? false}
      onToggle={spies.onToggle}
      drag={{
        over: o.over ?? false,
        dragging: o.dragging ?? false,
        onStart: spies.onDragStart,
        onOver: spies.onDragOver,
        onLeave: spies.onDragLeave,
        onDrop: spies.onDrop,
        onEnd: spies.onDragEnd,
      }}
    />,
  );
  return { ...spies, dispatch, article: screen.getByRole("article") };
}

const NAMING: ReadonlyArray<NamingNote> = [
  { level: "warn", text: "Naming warning.", fix: { label: "Fix it", patch: { h: 0.5 } } },
  { level: "info", text: "Naming info." },
];

describe("ElementCard header", () => {
  it("numbers the card and shows its label and code", () => {
    const { article } = card({ k: 0 });
    expect(article.getAttribute("aria-label")).toBe("01 OVOLO V");
    expect(article.className).toBe("card");
  });

  it("marks the selection and drag state", () => {
    const { article } = card({ selected: true, over: true, dragging: true });
    expect(article.className).toBe("card selected over dragging");
    expect(article.getAttribute("aria-current")).toBe("true");
  });

  it("moves, duplicates and removes", () => {
    const { dispatch } = card({ k: 1, count: 3 });
    fireEvent.click(screen.getByRole("button", { name: "Move toward the inner side" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "move", side: "left", from: 1, to: 0 });
    fireEvent.click(screen.getByRole("button", { name: "Move toward the board edge" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "move", side: "left", from: 1, to: 3 });
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "duplicate", side: "left", index: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "remove", id: 7 });
    expect(dispatch).not.toHaveBeenCalledWith({ type: "select", id: 7 });
  });

  it("moves within its own side", () => {
    const { dispatch } = card({ side: "right", k: 1, count: 3 });
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "duplicate", side: "right", index: 1 });
  });

  it("disables moving past either end", () => {
    card({ k: 0, count: 1 });
    const inner = screen.getByRole("button", { name: "Move toward the inner side" });
    const edge = screen.getByRole("button", { name: "Move toward the board edge" });
    expect(inner.hasAttribute("disabled")).toBe(true);
    expect(edge.hasAttribute("disabled")).toBe(true);
  });

  it("selects on click and on focus", () => {
    const { dispatch, article } = card();
    fireEvent.click(article);
    fireEvent.focus(screen.getByLabelText("Width"));
    expect(dispatch).toHaveBeenCalledTimes(2);
    expect(dispatch).toHaveBeenLastCalledWith({ type: "select", id: 7 });
  });

  it("toggles without selecting", () => {
    const { onToggle, dispatch } = card();
    const toggle = screen.getByRole("button", { name: /OVOLO/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(toggle);
    expect(onToggle).toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe("ElementCard notes", () => {
  it("shows warnings and fixes, and other notes behind an icon", () => {
    const { dispatch } = card({ notes: NAMING });
    const texts = (): ReadonlyArray<string | null> =>
      screen.getAllByRole("listitem").map((n) => n.textContent);
    expect(texts()).toEqual(["!Naming warning.Fix it"]);
    const icon = screen.getByRole("button", { name: "Show 1 naming note" });
    expect(icon.getAttribute("title")).toBe("Naming info.");
    fireEvent.click(icon);
    expect(dispatch).not.toHaveBeenCalled();
    expect(texts()).toEqual(["!Naming warning.Fix it", "iNaming info."]);
    expect(screen.getByRole("button", { name: "Hide 1 naming note" }).className).toBe(
      "note-icon on",
    );
    fireEvent.click(screen.getByRole("button", { name: "Fix it" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 7, patch: { h: 0.5 } });
  });

  it("has no note icon or list when every note is shown or there are none", () => {
    card({ notes: [nth(NAMING, 0)] });
    expect(screen.queryByRole("button", { name: /naming note/ })).toBeNull();
  });
});

describe("ElementCard controls", () => {
  it("starts a new undo step when a slider is pressed", () => {
    const { dispatch } = card();
    fireEvent.pointerDown(screen.getByLabelText("Width"));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "checkpoint" });
  });

  it("sets a parameter from its slider", () => {
    const { dispatch } = card();
    fireEvent.change(screen.getByLabelText("Width"), { target: { value: "0.5" } });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 7, patch: { w: 0.5 } });
  });

  it("sets the modifier and ignores an unknown one", () => {
    const { dispatch } = card();
    const select = screen.getByLabelText("Modifier");
    fireEvent.change(select, { target: { value: "back" } });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 7, patch: { mod: "back" } });
    const odd = document.createElement("option");
    odd.value = "odd";
    select.appendChild(odd);
    fireEvent.change(select, { target: { value: "odd" } });
    expect(dispatch).toHaveBeenCalledTimes(1);
  });

  it("shows a modifier and clears it with none", () => {
    const { dispatch } = card({ input: { type: "cove", mod: "back" } });
    const select = screen.getByLabelText("Modifier");
    expect(select).toHaveProperty("value", "back");
    fireEvent.change(select, { target: { value: "" } });
    expect(dispatch.mock.lastCall).toStrictEqual([
      { type: "update", id: 7, patch: { mod: undefined } },
    ]);
  });

  it("toggles an astragal's inner fillet", () => {
    const { dispatch } = card({ input: { type: "astragal" } });
    fireEvent.click(screen.getByLabelText("Inner fillet"));
    expect(dispatch).toHaveBeenLastCalledWith({
      type: "update",
      id: 7,
      patch: { innerFillet: false },
    });
  });

  it("toggles citing a fillet", () => {
    const { dispatch } = card({ input: { type: "fillet" } });
    fireEvent.click(screen.getByLabelText("Cite in name"));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 7, patch: { cite: false } });
  });

  it("has no extra controls for a quirk", () => {
    const { article } = card({ input: { type: "quirk" } });
    expect(article.querySelector(".extras")).toBeNull();
  });
});

describe("ElementCard collapsed", () => {
  it("shows one line of values with the worst note level", () => {
    const { article } = card({ input: { type: "fillet" }, collapsed: true, notes: NAMING });
    expect(within(article).queryByLabelText("Width")).toBeNull();
    expect(article.querySelector(".brief")?.textContent).toBe("Width 1⁄8″ · level · ! 1 note");
    expect(article.querySelector(".brief-notes")?.className).toBe("brief-notes level-warn");
    expect(screen.getByRole("button", { name: /OVOLO/ }).getAttribute("aria-expanded")).toBe(
      "false",
    );
  });

  it("counts a note with a fix, but not one behind the icon", () => {
    const fixable: NamingNote = { level: "info", text: "One.", fix: { label: "Fix", patch: {} } };
    const { article } = card({ input: { type: "fillet" }, collapsed: true, notes: [fixable] });
    expect(article.querySelector(".brief")?.textContent).toBe("Width 1⁄8″ · level · i 1 note");
  });

  it("leaves the count out when every note is behind the icon", () => {
    const { article } = card({
      input: { type: "fillet" },
      collapsed: true,
      notes: [{ level: "info", text: "One." }],
    });
    expect(article.querySelector(".brief-notes")).toBeNull();
  });

  it("has no count without notes", () => {
    const { article } = card({ input: { type: "fillet" }, collapsed: true });
    expect(article.querySelector(".brief-notes")).toBeNull();
  });
});

describe("ElementCard dragging", () => {
  it("starts a drag from the grip with the card as the image", () => {
    const { onDragStart, article } = card();
    const setData = vi.fn();
    const setDragImage = vi.fn();
    fireEvent.dragStart(screen.getByTitle("Drag to reorder"), {
      dataTransfer: { setData, setDragImage, effectAllowed: "" },
    });
    expect(setData).toHaveBeenCalledWith("text/plain", "sequence:1");
    expect(setDragImage).toHaveBeenCalledWith(article, 16, 16);
    expect(onDragStart).toHaveBeenCalled();
  });

  it("drags the grip itself if it has been moved out of its card", () => {
    const { article } = card();
    const grip = screen.getByTitle("Drag to reorder");
    const host = required(article.parentElement, HTMLElement);
    host.appendChild(grip);
    const setDragImage = vi.fn();
    fireEvent.dragStart(grip, {
      dataTransfer: { setData: vi.fn(), setDragImage, effectAllowed: "" },
    });
    expect(setDragImage).toHaveBeenCalledWith(grip, 16, 16);
  });

  it("passes drag over, drop and end to the list", () => {
    const { onDragOver, onDrop, onDragEnd, article } = card();
    fireEvent.dragOver(article);
    fireEvent.drop(article);
    fireEvent.dragEnd(article);
    expect(onDragOver).toHaveBeenCalled();
    expect(onDrop).toHaveBeenCalled();
    expect(onDragEnd).toHaveBeenCalled();
  });

  it("tells the list when a drag leaves the card, not when it moves onto a child", () => {
    const { onDragLeave, article } = card();
    fireEvent.dragLeave(article, { relatedTarget: screen.getByText("V") });
    expect(onDragLeave).not.toHaveBeenCalled();
    fireEvent.dragLeave(article, { relatedTarget: document.body });
    expect(onDragLeave).toHaveBeenCalledTimes(1);
  });

  it("reads the innermost step as raised or dropped from the center on a two-sided profile", () => {
    const { dispatch } = card({ k: 0, twoSided: true, input: { type: "fillet", step: 0.25 } });
    const step = screen.getByLabelText("Step ↑ raised ↓ dropped");
    expect(step.getAttribute("min")).toBe("-1");
    expect(screen.getByText("↑ 1⁄4″")).toBeTruthy();
    fireEvent.change(step, { target: { value: "0.5" } });
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 7, patch: { step: 0.5 } });
  });
});
