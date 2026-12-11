import { renderHook } from "@testing-library/react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { usePrintTitle } from "../../../src/ui/export/usePrintTitle";

function printing(): string {
  window.dispatchEvent(new Event("beforeprint"));
  const shown = document.title;
  window.dispatchEvent(new Event("afterprint"));
  return shown;
}

describe("usePrintTitle", () => {
  it("titles the page after the code while printing, then puts the title back", () => {
    document.title = "Designer";
    renderHook(() => {
      usePrintTitle("FRF");
    });
    expect(printing()).toBe("FRF_profile");
    expect(document.title).toBe("Designer");
  });

  it("follows the code as it changes, and stops once it is gone", () => {
    document.title = "Designer";
    const { rerender, unmount } = renderHook(
      ({ code }: { readonly code: string }) => {
        usePrintTitle(code);
      },
      { initialProps: { code: "FRF" } },
    );
    rerender({ code: "B" });
    expect(printing()).toBe("B_profile");
    unmount();
    expect(printing()).toBe("Designer");
  });
});
