import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { reportRejection } from "../../../src/ui/status/reportRejection";

describe("reportRejection", () => {
  it("passes a task's result through without a message", async () => {
    const report = vi.fn();
    await expect(reportRejection(Promise.resolve(3), report)).resolves.toBe(3);
    expect(report).not.toHaveBeenCalled();
  });

  it("shows a failure as an error, then rejects with it", async () => {
    const report = vi.fn();
    await expect(
      reportRejection(Promise.reject(new Error("Storage broke.")), report),
    ).rejects.toThrow(/Storage broke/);
    expect(report).toHaveBeenCalledExactlyOnceWith({ text: "Storage broke.", error: true });
  });

  it("shows a reason that isn't an error as text", async () => {
    const report = vi.fn();
    const failing = vi.fn<() => Promise<number>>().mockRejectedValue("quota");
    await expect(reportRejection(failing(), report)).rejects.toBe("quota");
    expect(report).toHaveBeenCalledExactlyOnceWith({ text: "quota", error: true });
  });
});
