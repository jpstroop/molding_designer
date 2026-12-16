import { act } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import type { JSX } from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { useMediaQuery } from "../../../src/ui/events/useMediaQuery";
import { mediaQuery } from "../../support/mediaQuery";

const QUERY = "(min-width: 1px)";

function Matches({ query }: { readonly query: string }): JSX.Element {
  return <p>{useMediaQuery(query) ? "matches" : "doesn't match"}</p>;
}

describe("useMediaQuery", () => {
  it("is false while the query doesn't match", () => {
    render(<Matches query={QUERY} />);
    expect(screen.getByText("doesn't match")).toBeDefined();
  });

  it("follows the query as it changes, listening until unmounted", () => {
    const media = mediaQuery(QUERY, true);
    const { unmount } = render(<Matches query={QUERY} />);
    expect(screen.getByText("matches")).toBeDefined();
    act(() => {
      media.change(false);
    });
    expect(screen.getByText("doesn't match")).toBeDefined();
    act(() => {
      media.change(true);
    });
    expect(screen.getByText("matches")).toBeDefined();
    expect(media.listeners()).toBe(1);
    unmount();
    expect(media.listeners()).toBe(0);
  });

  it("listens to a new query when it is given one", () => {
    const media = mediaQuery(QUERY, true);
    const { rerender } = render(<Matches query="(max-width: 1px)" />);
    expect(screen.getByText("doesn't match")).toBeDefined();
    expect(media.listeners()).toBe(0);
    rerender(<Matches query={QUERY} />);
    expect(screen.getByText("matches")).toBeDefined();
    expect(media.listeners()).toBe(1);
  });
});
