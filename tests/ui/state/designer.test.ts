import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { codeVariants } from "../../../src/core/naming/codes";
import { createElements } from "../../../src/core/element";
import type { ElementPatch } from "../../../src/core/element";
import { CENTER_ID } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { exportDocument } from "../../../src/core/schema/document";
import { serializeDocument } from "../../../src/core/schema/document";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { DesignerState } from "../../../src/ui/state/designer";
import { START } from "../../../src/ui/state/designer";
import { designerReducer } from "../../../src/ui/state/designer";
import { initialState } from "../../../src/ui/state/designer";

const S0 = initialState(undefined);

function run(...actions: ReadonlyArray<DesignerAction>): DesignerState {
  return actions.reduce(designerReducer, S0);
}

function types(s: DesignerState): ReadonlyArray<string> {
  return s.els.map((e) => e.type);
}

describe("initialState", () => {
  it("starts with FILLET, REVERSE OGEE and FILLET, the ogee selected", () => {
    expect(types(S0)).toEqual(["fillet", "reverseOgee", "fillet"]);
    expect(S0.selected).toBe(START[1]?.id);
    expect(S0).toMatchObject({ ppi: 192, message: undefined });
  });
});

describe("initialState with a saved profile", () => {
  it("restores the saved elements with nothing selected", () => {
    const els = createElements([{ type: "bead" }]);
    expect(initialState({ els, right: ONE_SIDED })).toMatchObject({
      els,
      selected: undefined,
    });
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

  it("updates, selects and clears", () => {
    expect(run({ type: "update", id: 2, patch: { w: 1 } }).els[1]?.w).toBe(1);
    expect(run({ type: "select", id: 3 }).selected).toBe(3);
    expect(run({ type: "select", id: S0.selected ?? 0 })).toBe(S0);
    expect(run({ type: "clear" })).toMatchObject({ els: [], selected: undefined });
  });
});

describe("two-sided profiles", () => {
  const right = (st: DesignerState): ReadonlyArray<string> => st.right.elements.map((e) => e.type);

  const center = (patch: ElementPatch): DesignerAction => ({
    type: "update",
    id: CENTER_ID,
    patch,
  });

  it("mirrors the left side and sets the center element, as undoable changes", () => {
    const s = run({ type: "sides", mode: "mirror" }, center({ type: "bead" }));
    expect(s.right).toEqual({
      elements: [],
      mirror: true,
      center: patchCenter(NO_CENTER, { type: "bead" }),
    });
    expect(s.history.past).toHaveLength(2);
    expect(designerReducer(s, { type: "undo" }).right.center).toBe(NO_CENTER);
  });

  it("moves an element onto the center line, selects it, and refuses one that can't go there", () => {
    const s = run(
      { type: "sides", mode: "mirror" },
      { type: "center", source: { kind: "side", side: "left", index: 0 } },
    );
    expect(types(s)).toEqual(["reverseOgee", "fillet"]);
    expect(s.right.center).toEqual({ ...START[0], id: CENTER_ID, step: 0 });
    expect(s.selected).toBe(CENTER_ID);
    expect(designerReducer(s, { type: "undo" }).els).toBe(START);
    const refused = run({ type: "sides", mode: "mirror" });
    expect(
      designerReducer(refused, { type: "center", source: { kind: "new", type: "ogee" } }),
    ).toBe(refused);
  });

  it("ignores a sides or center setting that changes nothing", () => {
    expect(run({ type: "sides", mode: "one" })).toBe(S0);
    expect(run(center({ w: 0 }))).toBe(S0);
  });

  it("removes the selected element, the center element back to none, or nothing", () => {
    expect(run({ type: "deselect" }, { type: "removeSelected" }).els).toBe(S0.els);
    const left = run({ type: "removeSelected" });
    expect(types(left)).toEqual(types(S0).filter((_, k) => k !== 1));
    expect(left.selected).toBeUndefined();
    const bead = run({ type: "sides", mode: "mirror" }, center({ type: "bead" }), {
      type: "select",
      id: CENTER_ID,
    });
    const gone = designerReducer(bead, { type: "removeSelected" });
    expect(gone.right.center).toBe(NO_CENTER);
    expect(designerReducer(gone, { type: "undo" }).right.center.type).toBe("bead");
  });

  it("groups a center slider drag into one undo step", () => {
    const s = run(center({ w: 0.25 }), center({ w: 0.5 }));
    expect(s.right.center.w).toBe(0.5);
    expect(s.history.past).toHaveLength(1);
  });

  it("starts a two-sided profile from a copy of the left side, with new ids", () => {
    const s = run({ type: "sides", mode: "mirror" }, { type: "sides", mode: "two" });
    expect(s.right.mirror).toBe(false);
    expect(right(s)).toEqual(types(S0));
    const ids = [...s.els, ...s.right.elements].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps the right side's own elements when switching to and from the mirror", () => {
    const own = run({ type: "sides", mode: "two" }, { type: "remove", id: 5 });
    const back = designerReducer(designerReducer(own, { type: "sides", mode: "mirror" }), {
      type: "sides",
      mode: "two",
    });
    expect(back.right.elements).toBe(own.right.elements);
  });

  it("drops the right side when made one-sided, keeping a selection on the left", () => {
    const two = run({ type: "sides", mode: "two" }, center({ type: "bead" }));
    const onLeft = designerReducer(two, { type: "sides", mode: "one" });
    expect(onLeft.right).toEqual(ONE_SIDED);
    expect(onLeft.selected).toBe(S0.selected);
    expect(designerReducer(onLeft, { type: "undo" }).right).toBe(two.right);
    const onRight = designerReducer(two, { type: "select", id: 5 });
    expect(designerReducer(onRight, { type: "sides", mode: "one" }).selected).toBeUndefined();
  });

  it("edits the right side with ids unique across both sides", () => {
    const s = run(
      { type: "insert", side: "right", elementType: "bead", index: 0 },
      { type: "insert", side: "right", elementType: "cove", index: 1 },
      { type: "move", side: "right", from: 1, to: 0 },
      { type: "duplicate", side: "right", index: 0 },
      { type: "place", side: "right", from: 0, slot: 2 },
    );
    expect(right(s)).toEqual(["cove", "bead", "cove"]);
    expect(types(s)).toEqual(types(S0));
    const ids = [...s.els, ...s.right.elements].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    const bead = s.right.elements[1];
    const patched = designerReducer(s, { type: "update", id: bead?.id ?? 0, patch: { w: 0.5 } });
    expect(patched.right.elements[1]?.w).toBe(0.5);
    expect(patched.els).toBe(s.els);
    const removed = designerReducer(s, { type: "remove", id: bead?.id ?? 0 });
    expect(right(removed)).toEqual(["cove", "cove"]);
    expect(removed.els).toBe(s.els);
  });

  it("clears and starts from a code one-sided", () => {
    const two = run({ type: "sides", mode: "mirror" });
    const cleared = designerReducer(two, { type: "clear" });
    expect(cleared.right).toEqual(ONE_SIDED);
    expect(cleared.message?.text).toMatch(/^Started a new profile\. Undo brings/);
    expect(designerReducer(two, { type: "seed", code: "QOB" }).right).toEqual(ONE_SIDED);
  });
});

describe("settings", () => {
  it("sets the zoom", () => {
    expect(run({ type: "zoom", ppi: 64 }).ppi).toBe(64);
  });

  it("sets and clears the status message", () => {
    const m = { text: "Hi", error: false };
    expect(run({ type: "message", message: m }).message).toBe(m);
    const cleared = run({ type: "message", message: m }, { type: "message", message: undefined });
    expect(cleared.message).toBeUndefined();
  });
});

describe("load", () => {
  it("loads a document", () => {
    const els = createElements([{ type: "quirk" }, { type: "ogee" }]);
    const opts = DEFAULT_NAMING_OPTIONS;
    const a = analyze(els, opts);
    const text = serializeDocument(
      exportDocument(els, ONE_SIDED, a.naming.name, codeVariants(els, opts, a)),
    );
    const s = run({ type: "load", text });
    expect(types(s)).toEqual(["quirk", "ogee"]);
    expect(s.selected).toBe(1);
    expect(s.message).toEqual({ text: "Loaded 2 elements.", error: false });
  });

  it("loads a right side with ids after the left side's", () => {
    const text = JSON.stringify({
      version: 3,
      elements: [{ type: "fillet" }],
      right: {
        mirror: false,
        center: { type: "fillet", width: 0.25 },
        elements: [{ type: "bead" }],
      },
    });
    const s = run({ type: "load", text });
    expect(s.right.center.w).toBe(0.25);
    expect(s.right.elements.map((e) => e.id)).toEqual([2]);
  });

  it("says when a version 1 document was converted", () => {
    const s = run({ type: "load", text: '{"elements": [{"type": "fillet", "width": 0.25}]}' });
    expect(s.message?.text).toBe(
      "Loaded 1 element (converted from version 1: steps re-based to raised/dropped).",
    );
  });

  it("reports a document it can't read and keeps the profile", () => {
    const s = run({ type: "load", text: "{" });
    expect(s.els).toBe(S0.els);
    expect(s.message?.error).toBe(true);
    expect(s.message?.text).toMatch(/^That is not valid JSON/);
    expect(run({ type: "load", text: "{}" }).message?.text).toBe('No "elements" array found.');
  });
});

describe("undo and redo", () => {
  it("takes back and restores a change", () => {
    const s = run({ type: "insert", side: "left", elementType: "bead", index: 0 });
    const back = designerReducer(s, { type: "undo" });
    expect(back.els).toBe(S0.els);
    expect(back.selected).toBe(S0.selected);
    expect(designerReducer(back, { type: "redo" }).els).toBe(s.els);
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
    expect(designerReducer(drag, { type: "undo" }).els).toBe(S0.els);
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
});

describe("seed", () => {
  it("replaces the profile from a code and can be undone", () => {
    const s = run({ type: "seed", code: " left eQOB " });
    expect(types(s)).toEqual(["quirk", "ogee", "bead"]);
    expect(s.selected).toBe(1);
    expect(s.message?.text).toBe(
      "Started from left eQOB: 3 elements at default sizes. Undo brings back the last profile.",
    );
    expect(designerReducer(s, { type: "undo" }).els).toBe(S0.els);
  });

  it("reports a code it can't read and keeps the profile", () => {
    const s = run({ type: "seed", code: "QxB" });
    expect(s.els).toBe(S0.els);
    expect(s.message).toEqual({
      text: 'Position 2: "x" isn\'t an element letter or a modifier.',
      error: true,
    });
  });
});
