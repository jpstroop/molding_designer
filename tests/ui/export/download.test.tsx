import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { downloadJson } from "../../../src/ui/export/download";
import { profileFileName } from "../../../src/ui/export/download";
import { printTitle } from "../../../src/ui/export/download";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("profileFileName", () => {
  it("slugifies the profile's name", () => {
    expect(profileFileName("Crown, Café (2)")).toBe("crown-cafe-2.json");
    expect(profileFileName("QOB")).toBe("qob.json");
  });

  it("falls back to molding-profile when nothing is left", () => {
    expect(profileFileName("“”")).toBe("molding-profile.json");
    expect(profileFileName("")).toBe("molding-profile.json");
  });
});

describe("printTitle", () => {
  it("names a saved PDF after the code", () => {
    expect(printTitle("FRCdF")).toBe("FRCdF_profile");
    expect(printTitle("Q O B")).toBe("QOB_profile");
    expect(printTitle("none")).toBe("molding_profile");
    expect(printTitle("")).toBe("molding_profile");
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
