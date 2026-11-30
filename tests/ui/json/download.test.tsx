import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { downloadJson } from "../../../src/ui/json/download";
import { downloadName } from "../../../src/ui/json/download";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("downloadName", () => {
  it("names the file after the code without spaces", () => {
    expect(downloadName("QOB")).toBe("QOB.json");
    expect(downloadName("F R F")).toBe("FRF.json");
  });

  it("falls back to molding when nothing is cited", () => {
    expect(downloadName("none")).toBe("molding.json");
    expect(downloadName("")).toBe("molding.json");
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
    downloadJson('{"a": 1}', "QOB.json");
    expect(click).toHaveBeenCalled();
    expect(revoke).toHaveBeenCalledWith("blob:test");
    const blob = create.mock.calls[0]?.[0];
    expect(blob?.type).toBe("application/json");
    expect(await blob?.text()).toBe('{"a": 1}');
  });
});
