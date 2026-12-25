import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ProfileElementInput } from "../../../src/core/element";
import { createElements } from "../../../src/core/element";
import type { RightSide } from "../../../src/core/sides";
import { NO_CENTER } from "../../../src/core/sides";
import { ONE_SIDED } from "../../../src/core/sides";
import { patchCenter } from "../../../src/core/sides";
import { sidesMode } from "../../../src/core/sides";
import type { DesignerAction } from "../../../src/ui/state/designer";
import type { DesignerState } from "../../../src/ui/state/designer";
import { designerReducer } from "../../../src/ui/state/designer";
import { SAMPLE } from "../../../src/ui/state/sample";
import { S } from "../../support/boardFace";
import { S0 } from "../../support/designerState";

describe("the board face", () => {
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
