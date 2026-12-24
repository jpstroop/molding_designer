import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createElements } from "../../../src/core/element";
import { ONE_SIDED } from "../../../src/core/sides";
import { designerReducer } from "../../../src/ui/state/designer";
import { SAMPLE } from "../../../src/ui/state/sample";
import { START } from "../../../src/ui/state/sample";
import { run } from "../../support/designerState";
import { S0 } from "../../support/designerState";
import { types } from "../../support/designerState";

describe("INITIAL_STATE", () => {
  it("starts with FILLET, REVERSE OGEE and FILLET, the ogee selected", () => {
    expect(types(S0)).toEqual(["fillet", "reverseOgee", "fillet"]);
    expect(S0.selected).toBe(START[1]?.id);
    expect(S0).toMatchObject({ ppi: 192, message: undefined, right: ONE_SIDED });
  });
});

describe("open", () => {
  it("shows a profile, selecting its first element and starting its history afresh", () => {
    const changed = run({ type: "insert", side: "left", elementType: "bead", index: 0 });
    const left = createElements([{ type: "cove" }, { type: "bead" }]);
    const right = { ...ONE_SIDED, mirror: true };
    const opened = designerReducer(changed, { type: "open", profile: { left, right } });
    expect(opened.left).toBe(left);
    expect(opened.right).toBe(right);
    expect(opened.selected).toBe(1);
    expect(opened.history.past).toHaveLength(0);
    expect(designerReducer(opened, { type: "undo" })).toBe(opened);
    const empty = designerReducer(changed, { type: "open", profile: { left: [], right } });
    expect(empty.selected).toBeUndefined();
  });

  it("keeps the selection when the profile shown opens again, starting its history afresh", () => {
    const edited = run({ type: "zoom", ppi: 96 }, { type: "select", id: 3 });
    const reopened = designerReducer(edited, { type: "open", profile: SAMPLE });
    expect(reopened.selected).toBe(3);
    const mirrored = { ...ONE_SIDED, mirror: true };
    const other = designerReducer(edited, {
      type: "open",
      profile: { left: START, right: mirrored },
    });
    expect(other.selected).toBe(START[0]?.id);
  });
});

describe("sequence actions", () => {
  it("inserts and selects", () => {
    const s = run({ type: "insert", side: "left", elementType: "bead", index: 1 });
    expect(types(s)).toEqual(["fillet", "bead", "reverseOgee", "fillet"]);
    expect(s.selected).toBe(4);
  });

  it("moves, places, duplicates and removes", () => {
    expect(types(run({ type: "move", side: "left", from: 0, to: 3 }))).toEqual([
      "reverseOgee",
      "fillet",
      "fillet",
    ]);
    const placed = run({ type: "place", side: "left", from: 1, slot: 0 });
    expect(types(placed)).toEqual(["reverseOgee", "fillet", "fillet"]);
    expect(placed.selected).toBe(2);
    expect(run({ type: "place", side: "left", from: 7, slot: 0 }).selected).toBe(S0.selected);
    const dup = run({ type: "duplicate", side: "left", index: 0 });
    expect(types(dup)).toEqual(["fillet", "fillet", "reverseOgee", "fillet"]);
    expect(dup.selected).toBe(4);
    const removed = run({ type: "remove", id: 2 });
    expect(types(removed)).toEqual(["fillet", "fillet"]);
    expect(removed.selected).toBeUndefined();
  });

  it("deselects, starting a new undo step, and leaves no selection alone", () => {
    const s = run({ type: "update", id: 2, patch: { w: 0.8 } }, { type: "deselect" });
    expect(s.selected).toBeUndefined();
    expect(s.history.group).toBeUndefined();
    expect(designerReducer(s, { type: "deselect" })).toBe(s);
  });

  it("updates and selects", () => {
    expect(run({ type: "update", id: 2, patch: { w: 1 } }).left[1]?.w).toBe(1);
    expect(run({ type: "select", id: 3 }).selected).toBe(3);
    expect(run({ type: "select", id: S0.selected ?? 0 })).toBe(S0);
  });
});

describe("settings", () => {
  it("sets the zoom", () => {
    expect(run({ type: "zoom", ppi: 64 }).ppi).toBe(64);
  });

  it("fits the scale until it is zoomed, even to the scale it already has", () => {
    const fitted = run({ type: "fit", ppi: 304 });
    expect(fitted.ppi).toBe(304);
    expect(designerReducer(fitted, { type: "fit", ppi: 304 })).toBe(fitted);
    expect(designerReducer(fitted, { type: "fit", ppi: 256 }).ppi).toBe(256);
    const zoomed = designerReducer(fitted, { type: "zoom", ppi: 304 });
    expect(designerReducer(zoomed, { type: "fit", ppi: 256 })).toBe(zoomed);
    expect(designerReducer(zoomed, { type: "zoom", ppi: 64 }).ppi).toBe(64);
  });

  it("keeps the scale set with the slider through edits, undo and opening a profile", () => {
    const s = run(
      { type: "zoom", ppi: 96 },
      { type: "insert", side: "left", elementType: "bead", index: 0 },
      { type: "undo" },
      { type: "open", profile: { left: [], right: ONE_SIDED } },
      { type: "fit", ppi: 256 },
    );
    expect(s.ppi).toBe(96);
  });

  it("sets and clears the status message", () => {
    const m = { text: "Hi", error: false };
    expect(run({ type: "message", message: m }).message).toBe(m);
    const cleared = run({ type: "message", message: m }, { type: "message", message: undefined });
    expect(cleared.message).toBeUndefined();
  });
});

describe("unpress", () => {
  const edited = run({ type: "update", id: 2, patch: { w: 1 } });

  it("puts back the selection, the undo group and the mark at the face as before a press", () => {
    const before = { ...edited, faceStop: { id: 2, fields: ["w"] } };
    for (const press of [
      { type: "select", id: 3 },
      { type: "deselect" },
      { type: "checkpoint" },
    ] as const) {
      const pressed = designerReducer(before, press);
      expect(pressed).not.toEqual(before);
      expect(designerReducer(pressed, { type: "unpress", before })).toEqual(before);
    }
  });

  it("keeps the scale and message as they are now", () => {
    const { left, right, selected, history, faceStop } = edited;
    const before = { left, right, selected, history, faceStop };
    const zoomed = designerReducer(edited, { type: "zoom", ppi: 96 });
    expect(designerReducer(zoomed, { type: "unpress", before })).toEqual(zoomed);
  });

  it("does nothing once the profile has changed", () => {
    const undone = designerReducer(edited, { type: "undo" });
    expect(designerReducer(undone, { type: "unpress", before: edited })).toBe(undone);
    const sided = designerReducer(edited, { type: "sides", mode: "mirror" });
    expect(designerReducer(sided, { type: "unpress", before: edited })).toBe(sided);
  });
});

describe("undo and redo", () => {
  it("takes back and restores a change", () => {
    const s = run({ type: "insert", side: "left", elementType: "bead", index: 0 });
    const back = designerReducer(s, { type: "undo" });
    expect(back.left).toBe(S0.left);
    expect(back.selected).toBe(S0.selected);
    expect(designerReducer(back, { type: "redo" }).left).toBe(s.left);
  });

  it("does nothing with nothing to undo or redo", () => {
    expect(run({ type: "undo" })).toBe(S0);
    expect(run({ type: "redo" })).toBe(S0);
  });

  it("makes one step of a drag on one element's fields, and a new one after a checkpoint", () => {
    const drag = run(
      { type: "update", id: 2, patch: { w: 0.8 } },
      { type: "update", id: 2, patch: { w: 0.9 } },
      { type: "update", id: 2, patch: { w: 1 } },
    );
    expect(drag.history.past).toHaveLength(1);
    expect(designerReducer(drag, { type: "undo" }).left).toBe(S0.left);
    const again = [
      { type: "checkpoint" } as const,
      { type: "update", id: 2, patch: { w: 1.1 } } as const,
    ].reduce(designerReducer, drag);
    expect(again.history.past).toHaveLength(2);
  });

  it("starts a new step when an element is selected", () => {
    const s = run(
      { type: "update", id: 2, patch: { w: 0.8 } },
      { type: "select", id: 2 },
      { type: "update", id: 2, patch: { w: 0.9 } },
    );
    expect(s.history.past).toHaveLength(2);
  });

  it("doesn't record the view or a change that changes nothing", () => {
    expect(run({ type: "zoom", ppi: 64 }).history.past).toHaveLength(0);
    expect(run({ type: "move", side: "left", from: 9, to: 0 }).history.past).toHaveLength(0);
  });

  it("doesn't record an element dropped in its own place", () => {
    const moved = run({ type: "move", side: "left", from: 1, to: 2 });
    expect(moved.history.past).toHaveLength(0);
    const placed = run({ type: "place", side: "left", from: 1, slot: 1 });
    expect(placed.history.past).toHaveLength(0);
    expect(placed.left).toBe(S0.left);
  });
});
