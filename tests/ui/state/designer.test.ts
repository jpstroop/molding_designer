import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { analyze } from "../../../src/core/analysis";
import { DEFAULT_KIT } from "../../../src/core/cutcheck/kit";
import { createElements } from "../../../src/core/element";
import { DEFAULT_NAMING_OPTIONS } from "../../../src/core/naming/whelan";
import { exportDocument } from "../../../src/core/schema/v2";
import { serializeDocument } from "../../../src/core/schema/v2";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { DesignerState } from "../../../src/ui/state/designer";
import { START } from "../../../src/ui/state/designer";
import { designerReducer } from "../../../src/ui/state/designer";
import { initialState } from "../../../src/ui/state/designer";

const S0 = initialState(DEFAULT_KIT, undefined);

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
    expect(S0.opts).toBe(DEFAULT_NAMING_OPTIONS);
    expect(S0).toMatchObject({ kit: DEFAULT_KIT, checkOn: true, ppi: 192, message: undefined });
  });
});

describe("initialState with a saved profile", () => {
  it("restores the saved elements and options with nothing selected", () => {
    const els = createElements([{ type: "bead" }]);
    const opts = { ...DEFAULT_NAMING_OPTIONS, left: true };
    expect(initialState(DEFAULT_KIT, { els, opts })).toMatchObject({
      els,
      opts,
      selected: undefined,
    });
  });
});

describe("sequence actions", () => {
  it("inserts and selects", () => {
    const s = run({ type: "insert", elementType: "bead", index: 1 });
    expect(types(s)).toEqual(["fillet", "bead", "reverseOgee", "fillet"]);
    expect(s.selected).toBe(4);
  });

  it("moves, places, duplicates and removes", () => {
    expect(types(run({ type: "move", from: 0, to: 3 }))).toEqual([
      "reverseOgee",
      "fillet",
      "fillet",
    ]);
    const placed = run({ type: "place", from: 1, slot: 0 });
    expect(types(placed)).toEqual(["reverseOgee", "fillet", "fillet"]);
    expect(placed.selected).toBe(2);
    expect(run({ type: "place", from: 7, slot: 0 }).selected).toBe(S0.selected);
    const dup = run({ type: "duplicate", index: 0 });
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

describe("settings", () => {
  it("patches options and kit, and sets the check and zoom", () => {
    expect(run({ type: "options", patch: { left: true } }).opts).toEqual({
      ...DEFAULT_NAMING_OPTIONS,
      left: true,
    });
    expect(run({ type: "kit", patch: { hr: [] } }).kit).toEqual({ ...DEFAULT_KIT, hr: [] });
    expect(run({ type: "check", on: false }).checkOn).toBe(false);
    expect(run({ type: "zoom", ppi: 64 }).ppi).toBe(64);
  });

  it("sets and clears the status message", () => {
    const m = { text: "Hi", error: false };
    expect(run({ type: "message", message: m }).message).toBe(m);
    const cleared = run({ type: "message", message: m }, { type: "message", message: undefined });
    expect(cleared.message).toBeUndefined();
  });
});

describe("snapAll", () => {
  it("snaps and says how many", () => {
    const s = run(
      { type: "clear" },
      { type: "insert", elementType: "ovolo", index: 0 },
      { type: "update", id: 1, patch: { w: 0.3, h: 0.3 } },
      { type: "snapAll" },
    );
    expect(s.els[0]?.w).not.toBe(0.3);
    expect(s.message).toEqual({ text: "Snapped 1 curve to your planes.", error: false });
  });

  it("says when there is nothing to snap", () => {
    expect(run({ type: "snapAll" }).message?.text).toBe(
      "Nothing to snap: every true-circle curve already matches a plane.",
    );
  });
});

describe("load", () => {
  it("loads a version 2 document with its options", () => {
    const els = createElements([{ type: "quirk" }, { type: "ogee" }]);
    const opts = { ...DEFAULT_NAMING_OPTIONS, connectives: "every" as const };
    const text = serializeDocument(exportDocument(els, opts, analyze(els, opts, DEFAULT_KIT)));
    const s = run({ type: "load", text });
    expect(types(s)).toEqual(["quirk", "ogee"]);
    expect(s.selected).toBe(1);
    expect(s.opts).toEqual(opts);
    expect(s.message).toEqual({ text: "Loaded 2 elements.", error: false });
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
    const s = run({ type: "insert", elementType: "bead", index: 0 });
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

  it("records naming options but not the kit, view or a change that changes nothing", () => {
    expect(run({ type: "options", patch: { left: true } }).history.past).toHaveLength(1);
    expect(run({ type: "kit", patch: { hr: [] } }).history.past).toHaveLength(0);
    expect(run({ type: "zoom", ppi: 64 }).history.past).toHaveLength(0);
    expect(run({ type: "move", from: 9, to: 0 }).history.past).toHaveLength(0);
  });
});

describe("seed", () => {
  it("replaces the profile from a code, setting left and edge, and can be undone", () => {
    const s = run({ type: "seed", code: " left eQOB " });
    expect(types(s)).toEqual(["quirk", "ogee", "bead"]);
    expect(s.opts).toEqual({ ...DEFAULT_NAMING_OPTIONS, left: true, edge: true });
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
