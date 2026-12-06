import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { LOADING } from "../../../src/ui/state/library";
import { libraryReducer } from "../../../src/ui/state/library";

describe("libraryReducer", () => {
  it("starts loading, with nothing open", () => {
    expect(LOADING).toEqual({
      ready: false,
      openId: undefined,
      name: undefined,
      saving: "saved",
      problem: undefined,
    });
    expect(libraryReducer(LOADING, { type: "ready" }).ready).toBe(true);
  });

  it("follows the open profile, its name and how saving goes", () => {
    const shown = libraryReducer(LOADING, { type: "shown", id: "a", name: "Box" });
    expect(shown).toMatchObject({ openId: "a", name: "Box", saving: "saved" });
    const saving = libraryReducer(shown, { type: "saving", saving: "saving" });
    expect(saving.saving).toBe("saving");
    expect(libraryReducer(saving, { type: "renamed", id: "a", name: "Chest" }).name).toBe("Chest");
    expect(libraryReducer(saving, { type: "renamed", id: "b", name: "Chest" })).toBe(saving);
    const sample = libraryReducer(shown, { type: "shown", id: undefined, name: "" });
    expect(sample).toMatchObject({ openId: undefined, name: undefined });
    expect(libraryReducer(sample, { type: "opened", id: "c", name: "Lid" })).toMatchObject({
      openId: "c",
      name: "Lid",
    });
  });

  it("keeps the problem", () => {
    expect(libraryReducer(LOADING, { type: "problem", problem: "full" }).problem).toBe("full");
  });
});
