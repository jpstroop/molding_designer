import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { historyKey } from "../../../src/ui/events/historyKeys";

const NONE = { key: "z", metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

describe("historyKey", () => {
  it("undoes on ⌘Z or Ctrl+Z and redoes with Shift or Ctrl+Y", () => {
    expect(historyKey({ ...NONE, metaKey: true })).toEqual({ type: "undo" });
    expect(historyKey({ ...NONE, ctrlKey: true, key: "Z" })).toEqual({ type: "undo" });
    expect(historyKey({ ...NONE, metaKey: true, shiftKey: true })).toEqual({ type: "redo" });
    expect(historyKey({ ...NONE, ctrlKey: true, key: "y" })).toEqual({ type: "redo" });
  });

  it("ignores other keys and combinations", () => {
    expect(historyKey(NONE)).toBeUndefined();
    expect(historyKey({ ...NONE, metaKey: true, altKey: true })).toBeUndefined();
    expect(historyKey({ ...NONE, metaKey: true, key: "y" })).toBeUndefined();
    expect(historyKey({ ...NONE, ctrlKey: true, shiftKey: true, key: "y" })).toBeUndefined();
    expect(historyKey({ ...NONE, metaKey: true, key: "a" })).toBeUndefined();
  });
});
