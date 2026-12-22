import type { ProfileElement } from "../../core/element";
import type { RightSide } from "../../core/sides";

/** What undo restores: both sides of the profile and the selection. */
export interface Snapshot {
  readonly left: ReadonlyArray<ProfileElement>;
  readonly right: RightSide;
  readonly selected: number | undefined;
}

/** Undo and redo stacks, newest last, and the group the last change belongs to. */
export interface History {
  readonly past: ReadonlyArray<Snapshot>;
  readonly future: ReadonlyArray<Snapshot>;
  readonly group: string | undefined;
}

/** How many changes undo remembers. */
export const HISTORY_LIMIT = 100;

/** No changes to undo or redo. */
export const EMPTY_HISTORY: History = { past: [], future: [], group: undefined };

/**
 * Records a change made from `before`. A change in the same group as the last one, such as the
 * next step of a slider drag, joins it, so one undo takes back the whole drag. Any change clears
 * what could be redone.
 */
export function record(h: History, before: Snapshot, group: string | undefined): History {
  if (group !== undefined && group === h.group) return { ...h, future: [] };
  return { past: [...h.past, before].slice(-HISTORY_LIMIT), future: [], group };
}

/**
 * What a change in `group` started from: `current`, or when it joins the last change, as the next
 * step of a drag does, the snapshot before the first of them.
 */
export function groupStart(h: History, group: string | undefined, current: Snapshot): Snapshot {
  return (group !== undefined && group === h.group ? h.past.at(-1) : undefined) ?? current;
}

/** Starts a new group, so the next change is its own undo step. */
export function checkpoint(h: History): History {
  return h.group === undefined ? h : { ...h, group: undefined };
}

/** A move through the history: the snapshot to restore and the history after it. */
export interface Travel {
  readonly snapshot: Snapshot;
  readonly history: History;
}

/** Steps back one change from `current`, or undefined when there is nothing to undo. */
export function undo(h: History, current: Snapshot): Travel | undefined {
  const snapshot = h.past.at(-1);
  if (snapshot === undefined) return undefined;
  return {
    snapshot,
    history: { past: h.past.slice(0, -1), future: [...h.future, current], group: undefined },
  };
}

/** Steps forward one undone change from `current`, or undefined when there is nothing to redo. */
export function redo(h: History, current: Snapshot): Travel | undefined {
  const snapshot = h.future.at(-1);
  if (snapshot === undefined) return undefined;
  return {
    snapshot,
    history: { past: [...h.past, current], future: h.future.slice(0, -1), group: undefined },
  };
}
