import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import type { CenterPatch } from "../../../src/core/sides";
import type { RightSide } from "../../../src/core/sides";
import { CENTER_ID } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { sidesMode } from "../../../src/core/sides";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { DesignerState } from "../../../src/ui/state/designer";
import { START } from "../../../src/ui/state/sample";
import { designerReducer } from "../../../src/ui/state/designer";
import { INITIAL_STATE } from "../../../src/ui/state/designer";
import { SAMPLE } from "../../../src/ui/state/sample";

const S0 = INITIAL_STATE;

function run(...actions: ReadonlyArray<DesignerAction>): DesignerState {
  return actions.reduce(designerReducer, S0);
}

function types(s: DesignerState): ReadonlyArray<string> {
  return s.left.map((e) => e.type);
}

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

describe("the board face", () => {
  const S = 1 / 16;

  function open(
    inputs: ReadonlyArray<ProfileElementInput>,
    right = ONE_SIDED,
    ...actions: ReadonlyArray<DesignerAction>
  ): DesignerState {
    const profile = { left: createElements(inputs), right };
    return actions.reduce(designerReducer, designerReducer(S0, { type: "open", profile }));
  }

  /** The step handle or slider asking element 2 for a step of `n` sixteenths, from `from`. */
  function raise(from: number, n: number): DesignerAction {
    const way = Math.sign(n - from);
    const through = Array.from({ length: Math.max(Math.abs(n - from), 1) }, (_, i) => ({
      step: (from + way * i) * S,
    }));
    return { type: "adjust", id: 2, patch: { step: n * S }, through };
  }

  function steps(s: DesignerState): ReadonlyArray<number> {
    return s.left.map((e) => e.step / S);
  }

  const LOW: ReadonlyArray<ProfileElementInput> = [
    { type: "fillet" },
    { type: "fillet", step: -4 * S },
  ];
  const HIGH: ReadonlyArray<ProfileElementInput> = [
    { type: "fillet" },
    { type: "fillet", step: 4 * S },
  ];
  const STOP = { id: 2, fields: ["step"] };

  it("stops an adjustment and marks it, until one that isn't stopped", () => {
    const stopped = open(LOW, ONE_SIDED, raise(-4, 9));
    expect(steps(stopped)).toEqual([0, 0]);
    expect(stopped.faceStop).toEqual(STOP);
    expect(designerReducer(stopped, raise(-4, 12))).toBe(stopped);
    const at = designerReducer(stopped, raise(-4, 0));
    expect(at.faceStop).toBeUndefined();
    expect(at.left).toBe(stopped.left);
    const back = designerReducer(stopped, raise(-4, -2));
    expect(steps(back)).toEqual([0, -2]);
    expect(back.faceStop).toBeUndefined();
  });

  it("makes one undo step of a drag that stops, and none of one that can't move", () => {
    const s = open(LOW, ONE_SIDED, raise(-4, -3), raise(-4, 1), raise(-4, 9), raise(-4, -1));
    expect(s.history.past).toHaveLength(1);
    expect(steps(designerReducer(s, { type: "undo" }))).toEqual([0, -4]);
    const level = open([{ type: "fillet" }, { type: "fillet" }], ONE_SIDED, raise(0, 1));
    expect(level.faceStop).toEqual(STOP);
    expect(level.history.past).toHaveLength(0);
  });

  it("lets one drag bring a raised element down and back, and the next go no higher", () => {
    const down = open(HIGH, ONE_SIDED, raise(4, 1));
    expect(steps(down)).toEqual([0, 1]);
    expect(steps(designerReducer(down, raise(4, 6)))).toEqual([0, 4]);
    const next = designerReducer(designerReducer(down, { type: "checkpoint" }), raise(1, 6));
    expect(steps(next)).toEqual([0, 1]);
    expect(next.faceStop).toEqual(STOP);
  });

  it.each<readonly [string, DesignerAction]>([
    ["a press", { type: "checkpoint" }],
    ["selecting another element", { type: "select", id: 1 }],
    ["deselecting", { type: "deselect" }],
    ["undo", { type: "undo" }],
    ["opening a profile", { type: "open", profile: SAMPLE }],
    ["another change", { type: "update", id: 1, patch: { w: 1 } }],
    ["adding an element", { type: "insert", side: "left", elementType: "bead", index: 0 }],
  ])("clears the mark on %s", (_, action) => {
    const stopped = open(LOW, ONE_SIDED, { type: "select", id: 2 }, raise(-4, 9));
    expect(designerReducer(stopped, action).faceStop).toBeUndefined();
  });

  it("keeps the mark as the pointer lets go, which selects the element again, and on zooming", () => {
    const stopped = open(LOW, ONE_SIDED, { type: "select", id: 2 }, raise(-4, 9));
    const again = designerReducer(stopped, { type: "select", id: 2 });
    expect(again.faceStop).toEqual(STOP);
    expect(again.history.group).toBeUndefined();
    expect(designerReducer(again, { type: "zoom", ppi: 64 }).faceStop).toEqual(STOP);
  });

  it("starts an added, copied, moved or changed element no higher than the face, in one step", () => {
    const flat = [{ type: "fillet" }, { type: "fillet" }] as const;
    const added = open(flat, ONE_SIDED, {
      type: "insert",
      side: "left",
      elementType: "bead",
      index: 1,
    });
    expect(steps(added)).toEqual([0, -2, 0]);
    expect(added.faceStop).toBeUndefined();
    expect(added.history.past).toHaveLength(1);
    expect(steps(designerReducer(added, { type: "undo" }))).toEqual([0, 0]);

    const copied = open(HIGH, ONE_SIDED, { type: "duplicate", side: "left", index: 1 });
    expect(steps(copied)).toEqual([0, 4, 0]);

    const three = [{ type: "fillet" }, { type: "ovolo", h: 0.5 }, HIGH[1]] as const;
    const inputs = three.filter((e) => e !== undefined);
    const moved = open(inputs, ONE_SIDED, { type: "move", side: "left", from: 2, to: 1 });
    expect(steps(moved)).toEqual([0, 0, 0]);
    const placed = open(inputs, ONE_SIDED, { type: "place", side: "left", from: 2, slot: 1 });
    expect(placed.left).toEqual(moved.left);
    const nowhere = open(inputs, ONE_SIDED, { type: "move", side: "left", from: 9, to: 1 });
    expect(nowhere.history.past).toHaveLength(0);

    const changed = open(flat, ONE_SIDED, { type: "update", id: 2, patch: { type: "bead" } });
    expect(steps(changed)).toEqual([0, -1]);
  });

  const HELD: ReadonlyArray<ProfileElementInput> = [
    { type: "fillet" },
    { type: "fillet", step: -4 * S },
    { type: "ovolo", h: 0.5, step: 4 * S },
    { type: "fillet", step: 8 * S },
  ];

  it.each<readonly [string, DesignerAction, ReadonlyArray<number>, number | undefined]>([
    ["removing", { type: "remove", id: 3 }, [0, -4, 4], undefined],
    ["deleting the selected", { type: "removeSelected" }, [0, -4, 4], undefined],
    ["moving", { type: "move", side: "left", from: 2, to: 4 }, [0, -4, 4, 0], 3],
    ["carrying", { type: "place", side: "left", from: 2, slot: 3 }, [0, -4, 4, 0], 3],
  ])("fits what %s an element leaves to the face, in one step", (_, action, fitted, selected) => {
    const s = open(HELD, ONE_SIDED, { type: "select", id: 3 });
    const taken = designerReducer(s, action);
    expect(steps(taken)).toEqual(fitted);
    expect(taken.selected).toBe(selected);
    expect(taken.history.past).toHaveLength(1);
    const back = designerReducer(taken, { type: "undo" });
    expect(back.left).toBe(s.left);
    expect(back.selected).toBe(3);
    expect(designerReducer(back, { type: "redo" }).left).toBe(taken.left);
  });

  const QUIRKED: ReadonlyArray<ProfileElementInput> = [
    { type: "fillet", step: -S },
    { type: "quirk", step: S },
    { type: "ovolo", h: 0.5, step: -8 * S },
  ];
  const RAISED = QUIRKED.map((e, k) => (k === 0 ? { ...e, step: 4 * S } : e));

  it.each<
    readonly [string, ReadonlyArray<ProfileElementInput>, DesignerAction, ReadonlyArray<number>]
  >([
    ["moving", QUIRKED, { type: "move", side: "left", from: 1, to: 0 }, [0, -1, -8]],
    ["placing", QUIRKED, { type: "place", side: "left", from: 1, slot: 0 }, [0, -1, -8]],
    ["removing", QUIRKED, { type: "remove", id: 1 }, [0, -8]],
    [
      "adding",
      RAISED,
      { type: "insert", side: "left", elementType: "fillet", index: 3 },
      [0, 1, -8, 0],
    ],
    ["duplicating", RAISED, { type: "duplicate", side: "left", index: 2 }, [0, 1, -8, -8]],
  ])("levels a raised element left innermost by %s, in one step", (_, inputs, action, leveled) => {
    const s = open(inputs);
    const edited = designerReducer(s, action);
    expect(steps(edited)).toEqual(leveled);
    expect(edited.history.past).toHaveLength(1);
    const back = designerReducer(edited, { type: "undo" });
    expect(back.left).toBe(s.left);
    expect(designerReducer(back, { type: "redo" }).left).toBe(edited.left);
  });

  it("keeps a raised innermost step a profile is opened with", () => {
    const left = createElements(RAISED);
    const s = designerReducer(S0, { type: "open", profile: { left, right: ONE_SIDED } });
    expect(s.left).toBe(left);
    expect(designerReducer(s, { type: "select", id: 2 }).left).toBe(left);
  });

  it("keeps a raised element innermost on either side of a two-sided profile", () => {
    const elements = createElements(QUIRKED).map((e) => ({ ...e, id: e.id + 3 }));
    const s = open(QUIRKED, { ...ONE_SIDED, elements }, { type: "remove", id: 1 });
    expect(steps(s)).toEqual([1, -8]);
    const right = designerReducer(s, { type: "remove", id: 4 }).right.elements;
    expect(right.map((e) => e.step / S)).toEqual([1, -8]);
  });

  it("leaves the steps of a two-sided or mirrored profile alone as an element goes", () => {
    const two = {
      ...ONE_SIDED,
      elements: createElements(HELD).map((e) => ({ ...e, id: e.id + 4 })),
    };
    for (const right of [two, { ...ONE_SIDED, mirror: true }]) {
      expect(steps(open(HELD, right, { type: "remove", id: 3 }))).toEqual([0, -4, 8]);
      const move = { type: "move", side: "left", from: 2, to: 4 } as const;
      expect(steps(open(HELD, right, move))).toEqual([0, -4, 8, 4]);
    }
    const right = open(HELD, two, { type: "remove", id: 7 }).right.elements;
    expect(right.map((e) => e.step / S)).toEqual([0, -4, 8]);
  });

  it("leaves a two-sided profile's steps free", () => {
    const mirrored = { ...ONE_SIDED, mirror: true };
    const s = open(LOW, mirrored, raise(-4, 9), {
      type: "insert",
      side: "left",
      elementType: "bead",
      index: 1,
    });
    expect(steps(s)).toEqual([0, 0, 9]);
    expect(s.faceStop).toBeUndefined();
  });

  const FREE: ReadonlyArray<ProfileElementInput> = [
    { type: "fillet", step: 2 * S },
    { type: "fillet", step: 4 * S },
    { type: "fillet", step: -2 * S },
    { type: "fillet", step: 3 * S },
  ];
  const BEAD = patchCenter(NO_CENTER, { type: "bead" });
  const MIRRORED = { elements: [], mirror: true, center: BEAD };
  const OWN_RIGHT = {
    elements: createElements([{ type: "cove" }], 5),
    mirror: false,
    center: BEAD,
  };

  it.each<readonly [string, RightSide, DesignerAction]>([
    ["switching a mirrored profile", MIRRORED, { type: "sides", mode: "one" }],
    ["switching a two-sided profile", OWN_RIGHT, { type: "sides", mode: "one" }],
    ["removing the right side's last element", OWN_RIGHT, { type: "remove", id: 5 }],
  ])("fits the left side to the face on %s to one-sided, in one step", (_, right, action) => {
    const s = open(FREE, right);
    const one = designerReducer(s, action);
    expect(sidesMode(one.right)).toBe("one");
    expect(steps(one)).toEqual([0, -1, -2, 3]);
    expect(one.history.past).toHaveLength(1);
    const back = designerReducer(one, { type: "undo" });
    expect(back.left).toBe(s.left);
    expect(back.right).toBe(s.right);
    expect(back.history.past).toHaveLength(0);
    const again = designerReducer(back, { type: "redo" });
    expect(again.left).toBe(one.left);
    expect(again.right).toBe(one.right);
  });

  it("leaves the left side alone when it fits, or when the profile stays two-sided", () => {
    for (const right of [MIRRORED, OWN_RIGHT]) {
      const low = open(LOW, right);
      expect(designerReducer(low, { type: "sides", mode: "one" }).left).toBe(low.left);
      const free = open(FREE, right);
      const mode = right.mirror ? "two" : "mirror";
      expect(designerReducer(free, { type: "sides", mode }).left).toBe(free.left);
    }
  });
});
