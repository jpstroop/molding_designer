import { useEffect } from "react";
import { printTitle } from "./printTitle";

/**
 * Titles the page after the profile's code while it prints, so a saved PDF is named for it, and
 * puts the page's own title back afterwards.
 */
export function usePrintTitle(code: string): void {
  useEffect(() => {
    const original = document.title;
    const before = (): void => {
      document.title = printTitle(code);
    };
    const after = (): void => {
      document.title = original;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return (): void => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, [code]);
}
