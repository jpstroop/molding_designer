import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { downloadName } from "../../../src/ui/export/download";
import { downloadText } from "../../../src/ui/export/download";
import { printTitle } from "../../../src/ui/export/download";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("downloadName", () => {
  it("names the file after the code without spaces", () => {
    expect(downloadName("QOB", "json")).toBe("QOB.json");
    expect(downloadName("left F R F", "json")).toBe("leftFRF.json");
  });

  it("falls back to molding when nothing is cited", () => {
    expect(downloadName("none", "json")).toBe("molding.json");
    expect(downloadName("", "json")).toBe("molding.json");
  });
});

describe("printTitle", () => {
  it("names a saved PDF after the code", () => {
    expect(printTitle("FRCdF")).toBe("FRCdF_profile");
    expect(printTitle("left eQOB")).toBe("lefteQOB_profile");
    expect(printTitle("none")).toBe("molding_profile");
  });
});

describe("downloadText", () => {
  it("clicks a temporary link to a blob of the given type, then frees the URL", async () => {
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
    downloadText("{}", "QOB.json", "application/json");
    expect(click).toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledWith("blob:test");
    const blob = create.mock.calls[0]?.[0];
    expect(blob?.type).toBe("application/json");
    expect(await blob?.text()).toBe("{}");
  });
});
