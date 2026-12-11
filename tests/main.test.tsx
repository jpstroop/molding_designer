import { act } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";

afterEach(() => {
  document.body.innerHTML = "";
  vi.resetModules();
});

describe("main", () => {
  it("renders the app into #root", async () => {
    document.body.innerHTML = '<div id="root"></div>';
    await act(async () => {
      await import("../src/main");
    });
    expect(document.querySelector("#root .dtaw-header")).not.toBeNull();
  });

  it("fails clearly without a #root element", async () => {
    await expect(import("../src/main")).rejects.toThrow(/The page has no #root element/);
  });
});
