import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { printTitle } from "../../../src/ui/export/printTitle";

describe("printTitle", () => {
  it("names a saved PDF after the code", () => {
    expect(printTitle("FRCdF")).toBe("FRCdF_profile");
    expect(printTitle("Q O B")).toBe("QOB_profile");
    expect(printTitle("none")).toBe("molding_profile");
    expect(printTitle("")).toBe("molding_profile");
  });
});
