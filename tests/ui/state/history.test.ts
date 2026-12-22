import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ONE_SIDED } from "../../../src/core/sides";
import { createElements } from "../../../src/core/element";
import type { Snapshot } from "../../../src/ui/state/history";
import { EMPTY_HISTORY } from "../../../src/ui/state/history";
import { HISTORY_LIMIT } from "../../../src/ui/state/history";
import { checkpoint } from "../../../src/ui/state/history";
import { groupStart } from "../../../src/ui/state/history";
import { record } from "../../../src/ui/state/history";
import { redo } from "../../../src/ui/state/history";
import { undo } from "../../../src/ui/state/history";

function snap(n: number): Snapshot {
  return {
    left: createElements(Array.from({ length: n }, () => ({ type: "fillet" as const }))),
    right: ONE_SIDED,
    selected: undefined,
  };
}

describe("history", () => {
  it("records changes and joins ones in the same group", () => {
    const a = record(EMPTY_HISTORY, snap(0), undefined);
    const b = record(a, snap(1), "drag");
    const c = record(b, snap(2), "drag");
    expect(c.past).toEqual([snap(0), snap(1)]);
    expect(record(c, snap(3), undefined).past).toHaveLength(3);
  });

  it("starts a new group after a checkpoint, and leaves an ungrouped history alone", () => {
    const b = record(EMPTY_HISTORY, snap(1), "drag");
    expect(record(checkpoint(b), snap(2), "drag").past).toHaveLength(2);
    expect(checkpoint(EMPTY_HISTORY)).toBe(EMPTY_HISTORY);
  });

  it("finds what a group started from, and the current state for any other change", () => {
    const h = record(record(EMPTY_HISTORY, snap(0), undefined), snap(1), "drag");
    const now = snap(2);
    expect(groupStart(h, "drag", now)).toEqual(snap(1));
    expect(groupStart(h, "other", now)).toBe(now);
    expect(groupStart(checkpoint(h), undefined, now)).toBe(now);
  });

  it("undoes and redoes, and a new change clears the redo stack", () => {
    const h = record(EMPTY_HISTORY, snap(0), undefined);
    const back = undo(h, snap(1));
    expect(back?.snapshot).toEqual(snap(0));
    expect(back?.history.future).toEqual([snap(1)]);
    const fwd = redo(back?.history ?? EMPTY_HISTORY, snap(0));
    expect(fwd?.snapshot).toEqual(snap(1));
    expect(fwd?.history.past).toEqual([snap(0)]);
    const joined = record({ ...(back?.history ?? EMPTY_HISTORY), group: "g" }, snap(0), "g");
    expect(joined.future).toEqual([]);
  });

  it("has nothing to undo or redo when empty", () => {
    expect(undo(EMPTY_HISTORY, snap(0))).toBeUndefined();
    expect(redo(EMPTY_HISTORY, snap(0))).toBeUndefined();
  });

  it("remembers only the last changes", () => {
    let h = EMPTY_HISTORY;
    for (let i = 0; i < HISTORY_LIMIT + 5; i++) h = record(h, snap(i % 3), undefined);
    expect(h.past).toHaveLength(HISTORY_LIMIT);
  });
});
