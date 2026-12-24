import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CenterPatch } from "../../../src/core/sides";
import { CENTER_ID } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { DesignerState } from "../../../src/ui/state/designer";
import { designerReducer } from "../../../src/ui/state/designer";
import { START } from "../../../src/ui/state/sample";
import { run } from "../../support/designerState";
import { S0 } from "../../support/designerState";
import { types } from "../../support/designerState";

describe("two-sided profiles", () => {
  const right = (st: DesignerState): ReadonlyArray<string> => st.right.elements.map((e) => e.type);

  const center = (patch: CenterPatch): DesignerAction => ({ type: "updateCenter", patch });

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
    expect(designerReducer(s, { type: "undo" }).left).toBe(START);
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
    expect(run({ type: "deselect" }, { type: "removeSelected" }).left).toBe(S0.left);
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
    const ids = [...s.left, ...s.right.elements].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("keeps the right side's own elements when switching to and from the mirror", () => {
    const twoSided = run({ type: "sides", mode: "two" }, { type: "remove", id: 5 });
    const back = designerReducer(designerReducer(twoSided, { type: "sides", mode: "mirror" }), {
      type: "sides",
      mode: "two",
    });
    expect(back.right.elements).toBe(twoSided.right.elements);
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

  it("clears a selection on the right side when mirrored, so Delete can't remove a hidden one", () => {
    const two = run({ type: "sides", mode: "two" });
    const onRight = designerReducer(two, { type: "select", id: 5 });
    const mirrored = designerReducer(onRight, { type: "sides", mode: "mirror" });
    expect(mirrored.selected).toBeUndefined();
    expect(designerReducer(mirrored, { type: "removeSelected" })).toBe(mirrored);
    const onLeft = designerReducer(two, { type: "sides", mode: "mirror" });
    expect(onLeft.selected).toBe(S0.selected);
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
    const ids = [...s.left, ...s.right.elements].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    const bead = s.right.elements[1];
    const patched = designerReducer(s, { type: "update", id: bead?.id ?? 0, patch: { w: 0.5 } });
    expect(patched.right.elements[1]?.w).toBe(0.5);
    expect(patched.left).toBe(s.left);
    const removed = designerReducer(s, { type: "remove", id: bead?.id ?? 0 });
    expect(right(removed)).toEqual(["cove", "cove"]);
    expect(removed.left).toBe(s.left);
  });
});
