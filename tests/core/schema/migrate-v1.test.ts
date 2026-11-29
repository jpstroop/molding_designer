import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { migrateV1 } from "../../../src/core/schema/migrate-v1";

describe("migrateV1", () => {
  it("moves each step inward and flips its sign", () => {
    const out = migrateV1(
      [{ type: "fillet", step: 0.125 }, { type: "fillet", step: -0.25 }, { type: "fillet" }],
      [undefined, undefined, undefined],
    );
    expect(out.map((e) => e.step)).toEqual([0, -0.125, 0.25]);
  });

  it("turns a quirk's width into its bottom width, capped at half its depth", () => {
    const [wide, plain] = migrateV1(
      [{ type: "quirk" }, { type: "quirk" }],
      [
        { depth: 0.125, width: 0.25 },
        { depth: undefined, width: undefined },
      ],
    );
    expect(wide).toEqual({ type: "quirk", step: 0, h: 0.125, w: 0.0625 });
    expect(plain).toEqual({ type: "quirk", step: -0, h: 0.125, w: 0.03125 });
  });
});
