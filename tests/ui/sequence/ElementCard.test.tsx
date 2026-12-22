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
import type { NamingNote } from "../../../src/core/naming/notes";
import { ElementCard } from "../../../src/ui/sequence/ElementCard";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { DragChannel } from "../../../src/ui/drag/dragChannel";
import { adjusting } from "../../support/designer";
import { renderInDesigner } from "../../support/designer";
import { letGo } from "../../support/dragging";
import { moveOver } from "../../support/dragging";
import { press } from "../../support/dragging";
import { nth } from "../../support/queries";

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
  readonly fixed?: boolean;
}

function card(o: Options = {}): {
  dispatch: Mock<(action: DesignerAction) => void>;
  onToggle: ReturnType<typeof vi.fn>;
  onStart: ReturnType<typeof vi.fn>;
  onEnd: ReturnType<typeof vi.fn>;
  over: ReturnType<typeof vi.fn>;
  leave: ReturnType<typeof vi.fn>;
  drop: ReturnType<typeof vi.fn>;
  drag: DragChannel;
  article: HTMLElement;
} {
  const spies = {
    onToggle: vi.fn(),
    onStart: vi.fn(),
    onEnd: vi.fn(),
    over: vi.fn(),
    leave: vi.fn(),
    drop: vi.fn(),
  };
  const { dispatch, drag } = renderInDesigner(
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
      onToggle={o.fixed === true ? undefined : spies.onToggle}
      drag={{
        over: o.over ?? false,
        dragging: o.dragging ?? false,
        source: { kind: "sequence", side: o.side ?? "left", index: o.k ?? 1 },
        events: { onStart: spies.onStart, onEnd: spies.onEnd },
        zone: { over: spies.over, leave: spies.leave, drop: spies.drop },
      }}
    />,
  );
  return { ...spies, dispatch, drag, article: screen.getByRole("article") };
}

const NAMING: ReadonlyArray<NamingNote> = [
  { level: "warn", text: "Naming warning.", fix: { label: "Fix it", patch: { h: 0.5 } } },
  { level: "info", text: "Naming info." },
];

const ACTIONS = /^(Move toward|Duplicate$|Remove$)/;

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

  it("moves, duplicates and removes its own element without selecting it", () => {
    const { dispatch } = card({ side: "right", k: 1, count: 3 });
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "duplicate", side: "right", index: 1 });
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "remove", id: 7 });
    expect(dispatch).not.toHaveBeenCalledWith({ type: "select", id: 7 });
  });

  it("reaches the buttons after the title and before the settings from the keyboard", () => {
    const { article } = card();
    const order = Array.from(article.querySelectorAll("button, input")).map(
      (control) =>
        control.getAttribute("aria-label") ??
        (control instanceof HTMLInputElement ? control.labels?.[0]?.textContent : undefined) ??
        control.textContent,
    );
    expect(order.slice(0, 6)).toEqual([
      "OVOLO V",
      "Move toward the inner side",
      "Move toward the board edge",
      "Duplicate",
      "Remove",
      "Width",
    ]);
  });

  it.each([false, true])("keeps its buttons while it can be unfolded, folded %s", (collapsed) => {
    const { article } = card({ collapsed });
    expect(within(article).getAllByRole("button", { name: ACTIONS })).toHaveLength(4);
    expect(article.className).toBe("card");
  });

  it("keeps its buttons when it stays open", () => {
    const { article } = card({ fixed: true });
    expect(within(article).getAllByRole("button", { name: ACTIONS })).toHaveLength(4);
    expect(article.className).toBe("card");
  });

  it("drops its buttons and fits one row when it stays folded", () => {
    const { article } = card({ fixed: true, collapsed: true });
    expect(within(article).queryAllByRole("button")).toHaveLength(0);
    expect(article.querySelector(".brief")).not.toBeNull();
    expect(article.className).toBe("card folded");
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

  it("shows the element's extra settings and sets them", () => {
    const { dispatch } = card({ input: { type: "fillet" } });
    fireEvent.click(screen.getByLabelText("Cite in name"));
    expect(dispatch).toHaveBeenLastCalledWith({ type: "update", id: 7, patch: { cite: false } });
  });

  it("sets a parameter from its slider", () => {
    const { dispatch } = card();
    fireEvent.change(screen.getByLabelText("Width"), { target: { value: "0.5" } });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(7, { w: 0.5 }));
  });
});

describe("ElementCard collapsed", () => {
  it("shows one line of values with the worst note level", () => {
    const { article } = card({ input: { type: "fillet" }, collapsed: true, notes: NAMING });
    expect(within(article).queryByLabelText("Width")).toBeNull();
    expect(article.querySelector(".brief")?.textContent).toBe("Width 1⁄8″ · level · ! 1 note");
    expect(article.querySelector(".brief-notes")?.className).toBe("brief-notes level-warn");
    expect(
      Array.from(article.querySelector(".brief")?.children ?? []).map((c) => c.className),
    ).toEqual(["brief-sizes", "brief-notes level-warn"]);
    expect(article.querySelector(".brief-sizes")?.textContent).toBe("Width 1⁄8″ · level");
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
  it("drags its element from the grip, telling the list as the drag starts and ends", () => {
    const { onStart, onEnd, drop, article } = card();
    press(screen.getByTitle("Drag to reorder"));
    moveOver(screen.getByText("V"));
    expect(onStart).toHaveBeenCalledTimes(1);
    letGo();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(drop).toHaveBeenCalledWith(
      { kind: "sequence", side: "left", index: 1 },
      expect.objectContaining({ currentTarget: article }),
    );
  });

  it("is a drop zone for the list while a drag is over it", () => {
    const { over, leave, drag, article } = card();
    drag.begin({ kind: "palette", elementType: "bead" });
    drag.over(screen.getByText("V"), 1, 2);
    expect(over).toHaveBeenCalledTimes(1);
    drag.over(null, 1, 2);
    expect(leave).toHaveBeenCalledTimes(1);
    expect(article.getAttribute("data-drop")).toBe("card");
  });

  it("reads the innermost step as raised or dropped from the center on a two-sided profile", () => {
    const { dispatch } = card({ k: 0, twoSided: true, input: { type: "fillet", step: 0.25 } });
    const step = screen.getByLabelText("Step ↑ raised ↓ dropped");
    expect(step.getAttribute("min")).toBe("-1");
    expect(screen.getByText("↑ 1⁄4″")).toBeTruthy();
    fireEvent.change(step, { target: { value: "0.5" } });
    expect(dispatch).toHaveBeenLastCalledWith(adjusting(7, { step: 0.5 }));
  });
});
