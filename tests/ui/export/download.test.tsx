import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { downloadJson } from "../../../src/ui/export/download";
import { jsonName } from "../../../src/ui/export/download";
import { printTitle } from "../../../src/ui/export/download";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("jsonName", () => {
  it("names the file after the code without spaces", () => {
    expect(jsonName("QOB")).toBe("QOB.json");
    expect(jsonName("Q O B")).toBe("QOB.json");
  });

  it("falls back to molding when nothing is cited", () => {
    expect(jsonName("none")).toBe("molding.json");
    expect(jsonName("")).toBe("molding.json");
  });
});

describe("printTitle", () => {
  it("names a saved PDF after the code", () => {
    expect(printTitle("FRCdF")).toBe("FRCdF_profile");
    expect(printTitle("Q O B")).toBe("QOB_profile");
    expect(printTitle("none")).toBe("molding_profile");
  });
});

describe("downloadJson", () => {
  it("clicks a temporary link to a JSON blob, then frees the URL", async () => {
    const create = vi.fn<(blob: Blob) => string>(() => "blob:test");
    const revoke = vi.fn();
    Object.defineProperty(URL, "createObjectURL", { value: create, configurable: true });
    Object.defineProperty(URL, "revokeObjectURL", { value: revoke, configurable: true });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.href).toBe("blob:test");
      expect(this.download).toBe("QOB.json");
    });
    downloadJson("{}", "QOB.json");
    expect(click).toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledWith("blob:test");
    const blob = create.mock.calls[0]?.[0];
    expect(blob?.type).toBe("application/json");
    expect(await blob?.text()).toBe("{}");
  });
});
