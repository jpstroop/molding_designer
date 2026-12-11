import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { reportRejection } from "../../../src/ui/status/reportRejection";

describe("reportRejection", () => {
  it("resolves without a message when the task succeeds", async () => {
    const report = vi.fn();
    await expect(reportRejection(Promise.resolve(3), report)).resolves.toBeUndefined();
    expect(report).not.toHaveBeenCalled();
  });

  it("shows a failure as an error, then resolves", async () => {
    const report = vi.fn();
    await expect(
      reportRejection(Promise.reject(new Error("Storage broke.")), report),
    ).resolves.toBeUndefined();
    expect(report).toHaveBeenCalledExactlyOnceWith({ text: "Storage broke.", error: true });
  });

  it("shows a reason that isn't an error as text", async () => {
    const report = vi.fn();
    const failing = vi.fn<() => Promise<number>>().mockRejectedValue("quota");
    await expect(reportRejection(failing(), report)).resolves.toBeUndefined();
    expect(report).toHaveBeenCalledExactlyOnceWith({ text: "quota", error: true });
  });
});
