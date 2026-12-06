import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { attempt } from "../../src/core/attempt";
import { attemptAsync } from "../../src/core/attempt";
import { CodeError } from "../../src/core/naming/fromCode";

describe("attempt", () => {
  it("returns the result when nothing is thrown", () => {
    expect(attempt(() => 3, CodeError)).toBe(3);
  });

  it("returns an error of the given kind", () => {
    const result = attempt(() => {
      throw new CodeError("too wide");
    }, CodeError);
    expect(result).toBeInstanceOf(CodeError);
  });

  it("rethrows any other error", () => {
    expect(() =>
      attempt(() => {
        throw new TypeError("a bug");
      }, CodeError),
    ).toThrow(/a bug/);
  });
});

describe("attemptAsync", () => {
  it("resolves to the result, or to an error of the given kind", async () => {
    await expect(attemptAsync(() => Promise.resolve(3), CodeError)).resolves.toBe(3);
    const error = await attemptAsync(() => Promise.reject(new CodeError("too wide")), CodeError);
    expect(error).toBeInstanceOf(CodeError);
  });

  it("rejects with any other error", async () => {
    await expect(
      attemptAsync(() => Promise.reject(new TypeError("a bug")), CodeError),
    ).rejects.toThrow(/a bug/);
  });
});
